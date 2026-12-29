import { useEffect, useState } from 'react'
import { completeDevice, loadResetLink, loadSessions, newRecoveryCodes, requestResetLink, resetPassword, signOutSessions, startDevice, type Session } from '../data/account'
import { getPasswordChecks } from '../data/passwordRules'

export type { NewDevice, Outcome, ResetResult, Session } from '../data/account'

export const useDeviceSecurity = () => ({ startDevice, completeDevice, newRecoveryCodes })

export const usePasswordReset = () => ({ requestResetLink, resetPassword, getPasswordChecks })

/** Where this account is signed in. */
export function useSessions() {
  const [sessions, setSessions] = useState<readonly Session[]>([])
  const reload = () => loadSessions().then(setSessions, () => undefined)
  useEffect(() => void loadSessions().then(setSessions, () => undefined), [])

  return {
    sessions,
    /** No ids: every other session. A failed request shows its own message. */
    signOut: (ids?: readonly string[]) => signOutSessions(ids).then(reload, () => undefined),
  }
}

/** The address behind a "forgot password" link. undefined while loading, null when it no longer works. */
export function useResetLink(token: string) {
  const [found, setFound] = useState<{ token: string; email: string | null }>()
  useEffect(() => {
    void loadResetLink(token).then((email) => setFound({ token, email }))
  }, [token])
  return found?.token === token ? found.email : undefined
}
