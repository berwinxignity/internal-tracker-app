import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  checkCode,
  checkPassword,
  checkRecoveryCode,
  getAdminName,
  setAdminName,
  type AuthResult,
} from '../data/adminAuthService'
import { isKnownDevice, isPretendingNewDevice, rememberDevice } from '../data/adminDevices'
import { renameAdmin } from '../data/adminUsers'

/**
 * 'setup': first sign-in, must set up the authenticator.
 * 'verify': signing in from a new device, must enter a code.
 */
export type AdminStage = 'setup' | 'verify' | 'signedIn'

interface AdminSession {
  email: string
  name: string
  stage: AdminStage
}

type SignInResult = { result: 'success'; stage: AdminStage } | { result: Exclude<AuthResult, 'success'> }

interface AdminSessionValue {
  session: AdminSession | null
  signIn: (email: string, password: string) => Promise<SignInResult>
  verifyCode: (code: string) => Promise<AuthResult>
  verifyRecoveryCode: (code: string) => Promise<AuthResult>
  completeSignIn: () => void
  rename: (name: string) => void
  signOut: () => void
}

const AdminSessionContext = createContext<AdminSessionValue | null>(null)

// Keeps a signed-in sample admin signed in after a refresh. The backend replaces this.
const STORAGE_KEY = 'admin-signed-in-email'

function storeEmail(email: string | null) {
  try {
    if (email) sessionStorage.setItem(STORAGE_KEY, email)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked: a refresh signs out.
  }
}

function restoreSession(): AdminSession | null {
  try {
    const email = sessionStorage.getItem(STORAGE_KEY)
    return email ? { email, name: getAdminName(email), stage: 'signedIn' } : null
  } catch {
    return null
  }
}

function getStage(email: string): AdminStage {
  if (isPretendingNewDevice()) return 'verify'
  return isKnownDevice(email) ? 'signedIn' : 'setup'
}

export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(restoreSession)

  const value = useMemo<AdminSessionValue>(
    () => ({
      session,
      async signIn(typedEmail, password) {
        const result = await checkPassword(typedEmail, password)
        if (result !== 'success') return { result }

        const email = typedEmail.trim().toLowerCase()
        const stage = getStage(email)
        setSession({ email, name: getAdminName(email), stage })
        storeEmail(stage === 'signedIn' ? email : null)
        return { result, stage }
      },
      verifyCode: (code) => checkCode(session?.email ?? '', code),
      verifyRecoveryCode: (code) => checkRecoveryCode(session?.email ?? '', code),
      completeSignIn() {
        if (!session) return
        rememberDevice(session.email)
        storeEmail(session.email)
        setSession({ ...session, stage: 'signedIn' })
      },
      rename(name) {
        if (!session) return
        setAdminName(session.email, name)
        renameAdmin(session.email, name)
        setSession({ ...session, name })
      },
      signOut() {
        storeEmail(null)
        setSession(null)
      },
    }),
    [session],
  )

  return <AdminSessionContext value={value}>{children}</AdminSessionContext>
}

export function useAdminSession(): AdminSessionValue {
  const value = useContext(AdminSessionContext)
  if (!value) throw new Error('useAdminSession must be used inside AdminSessionProvider')
  return value
}
