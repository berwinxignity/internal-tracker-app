import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, signOutAndLeave } from '../api'
import { reloadAdminNotifications } from '../data/adminNotifications'
import { reloadAdminProfile } from '../data/adminProfile'
import { adoptSignedInUser } from '../data/workspaceAuth'
import { AdminSessionContext, type AdminSessionValue, type AdminStage, type AuthenticatorSetup, type SignedInUser } from './adminSessionContext'

interface AdminSession {
  email: string
  name: string
  stage: AdminStage
}

/** Temporary: the workspace screens still read their own session store (see adoptSignedInUser). */
function adoptUser(user: SignedInUser) {
  adoptSignedInUser({
    tenantRef: user.tenantRef ?? 0,
    name: user.name,
    email: user.email,
    tenantName: user.tenantName ?? '',
    isAdmin: user.role === 'tenant_admin',
  })
}

export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<readonly string[] | null>(null)
  // Kept in memory only: it proves the password was right, and lasts 5 minutes.
  const ticket = useRef<string | null>(null)

  // After a refresh the cookie still signs the person in. Ask the backend who it is.
  useEffect(() => {
    let isCurrent = true
    api<SignedInUser>('GET', '/auth/me')
      .then((user) => {
        if (!isCurrent) return
        if (user.role === 'platform_admin') setSession({ email: user.email, name: user.name, stage: 'signedIn' })
        else adoptUser(user)
      })
      .catch(() => undefined) // not signed in, or the backend is off
      .finally(() => isCurrent && setIsReady(true))
    return () => {
      isCurrent = false
    }
  }, [])

  // The top bar shows the picture and the number of unread notifications.
  const isSignedIn = session?.stage === 'signedIn'
  useEffect(() => {
    if (!isSignedIn) return
    void reloadAdminProfile()
    void reloadAdminNotifications()
    const timer = setInterval(() => void reloadAdminNotifications(), 60_000)
    return () => clearInterval(timer)
  }, [isSignedIn])

  const value = useMemo<AdminSessionValue>(
    () => ({
      session,
      isReady,
      async signIn(typedEmail, password) {
        try {
          const email = typedEmail.trim().toLowerCase()
          const response = await api<{ step: 'code' | 'setup'; ticket: string }>('POST', '/auth/login', { email, password })
          ticket.current = response.ticket
          // The name is not known until the code is accepted.
          const stage = response.step === 'setup' ? 'setup' : 'verify'
          setRecoveryCodes(null)
          setSession({ email, name: '', stage })
          return { result: 'success', stage }
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) return { result: 'invalid' }
          if (error instanceof ApiError && error.status === 429) return { result: 'locked' }
          return { result: 'error' }
        }
      },
      async confirmSignIn(code) {
        if (!ticket.current) return { result: 'expired' }
        try {
          const user = await api<SignedInUser>('POST', '/auth/verify-code', { ticket: ticket.current, code })
          ticket.current = null
          // Only Platform Admins use this session. Client people get theirs in the workspace session.
          if (user.role === 'platform_admin') setSession({ email: user.email, name: user.name, stage: 'signedIn' })
          else adoptUser(user)
          return { result: 'success', user }
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) return { result: 'invalid' }
          if (error instanceof ApiError && error.status === 429) return { result: 'locked' }
          if (error instanceof ApiError && error.status === 400) {
            ticket.current = null
            return { result: 'expired' }
          }
          return { result: 'error' }
        }
      },
      completeSignIn() {
        setRecoveryCodes(null)
        if (session) setSession({ ...session, stage: 'signedIn' })
      },
      async startSetup() {
        if (!ticket.current) return null
        try {
          return await api<AuthenticatorSetup>('POST', '/auth/setup/start', { ticket: ticket.current })
        } catch {
          return null
        }
      },
      async completeSetup(setup, code) {
        try {
          const user = await api<SignedInUser & { recoveryCodes: string[] }>('POST', '/auth/setup/complete', { setup, code })
          ticket.current = null
          setRecoveryCodes(user.recoveryCodes)
          setSession({ email: user.email, name: user.name, stage: 'setup' })
          return 'success'
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) return 'invalid'
          if (error instanceof ApiError && error.status === 429) return 'locked'
          return 'error'
        }
      },
      recoveryCodes,
      adoptNewAdmin(admin, codes) {
        setRecoveryCodes(codes)
        setSession({ email: admin.email, name: admin.name, stage: 'setup' })
      },
      rename(name) {
        if (session) setSession({ ...session, name })
      },
      signOut() {
        ticket.current = null
        signOutAndLeave()
      },
    }),
    [session, isReady, recoveryCodes],
  )

  return <AdminSessionContext value={value}>{children}</AdminSessionContext>
}
