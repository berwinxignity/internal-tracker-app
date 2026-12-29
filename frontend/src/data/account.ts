/** The signed-in person's security, and "forgot password". The backend checks everything. */
import { api, ApiError, goToSignIn } from '../api'

export type Failure = 'invalid' | 'locked' | 'failed'
export type Outcome<T> = { result: 'success'; data: T } | { result: Failure }

/** A wrong code is a 400, so the person stays signed in. */
async function attempt<T>(call: Promise<T>): Promise<Outcome<T>> {
  try {
    return { result: 'success', data: await call }
  } catch (error) {
    if (!(error instanceof ApiError)) return { result: 'failed' }
    if (error.status === 401) goToSignIn() // the session ran out
    if (error.status === 429) return { result: 'locked' }
    return { result: (error.body as { error?: string } | null)?.error === 'invalid_code' ? 'invalid' : 'failed' }
  }
}

export interface NewDevice {
  setup: string
  setupKey: string
  qrPath: string
  qrSize: number
}

export const startDevice = (code: string) => attempt(api<NewDevice>('POST', '/auth/device/start', { code }))
export const completeDevice = (setup: string, code: string) => attempt(api('POST', '/auth/device/complete', { setup, code }))
export const newRecoveryCodes = (code: string) => attempt(api<{ codes: string[] }>('POST', '/auth/recovery-codes', { code }))

export interface Session {
  id: string
  /** Such as "Chrome on Windows". */
  name: string
  isPhone: boolean
  since: string
  isCurrent: boolean
}

export const loadSessions = () => api<Session[]>('GET', '/auth/sessions')
/** No ids: every other session. */
export const signOutSessions = (ids?: readonly string[]) => api('POST', '/auth/sessions/sign-out', { ids })

export const requestResetLink = (email: string) => api('POST', '/auth/forgot', { email })

/** The address a reset link belongs to. null: it ran out or was used. */
export const loadResetLink = (token: string) =>
  api<{ email: string }>('GET', `/auth/reset/${encodeURIComponent(token)}`).then(
    ({ email }) => email,
    () => null,
  )

export type ResetResult = 'success' | 'invalid' | 'locked' | 'expired' | 'weak' | 'failed'

export async function resetPassword(token: string, newPassword: string, code: string): Promise<ResetResult> {
  try {
    await api('POST', `/auth/reset/${encodeURIComponent(token)}`, { newPassword, code })
    return 'success'
  } catch (error) {
    if (!(error instanceof ApiError)) return 'failed'
    if (error.status === 404) return 'expired'
    if (error.status === 429) return 'locked'
    const problem = (error.body as { error?: string } | null)?.error
    return problem === 'invalid_code' ? 'invalid' : problem === 'weak_password' ? 'weak' : 'failed'
  }
}
