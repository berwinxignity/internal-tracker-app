import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, signOutAndLeave } from '../api'
import { checkCode, setAdminName } from '../data/adminAuthService'
import { renameAdmin } from '../data/adminUsers'
import { adoptSignedInUser } from '../data/workspaceAuth'
import { AdminSessionContext, type AdminSessionValue, type AdminStage, type SignedInUser } from './adminSessionContext'

export type { AdminStage, SignedInUser } from './adminSessionContext'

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

  const value = useMemo<AdminSessionValue>(
    () => ({
      session,
      isReady,
      async signIn(typedEmail, password) {
        try {
          const email = typedEmail.trim().toLowerCase()
          const response = await api<{ ticket: string }>('POST', '/auth/login', { email, password })
          ticket.current = response.ticket
          // The name is not known until the code is accepted.
          setSession({ email, name: '', stage: 'verify' })
          return { result: 'success', stage: 'verify' }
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
      verifyCode: (code) => checkCode(session?.email ?? '', code),
      completeSignIn() {
        if (session) setSession({ ...session, stage: 'signedIn' })
      },
      rename(name) {
        if (!session) return
        setAdminName(session.email, name)
        renameAdmin(session.email, name)
        setSession({ ...session, name })
      },
      signOut() {
        ticket.current = null
        signOutAndLeave()
      },
    }),
    [session, isReady],
  )

  return <AdminSessionContext value={value}>{children}</AdminSessionContext>
}

export function useAdminSession(): AdminSessionValue {
  const value = useContext(AdminSessionContext)
  if (!value) throw new Error('useAdminSession must be used inside AdminSessionProvider')
  return value
}
