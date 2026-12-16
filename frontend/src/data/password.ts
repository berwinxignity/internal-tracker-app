/** The signed-in person's password. The backend checks everything; nothing is kept in the browser. */
import { api, ApiError, goToSignIn } from '../api'

export type PasswordResult = 'success' | 'invalidPassword' | 'invalidCode' | 'weakPassword' | 'locked' | 'failed'

const problems: Record<string, PasswordResult> = {
  invalid_password: 'invalidPassword',
  invalid_code: 'invalidCode',
  weak_password: 'weakPassword',
  locked: 'locked',
}

/** On success every session has ended, so the person has to sign in again. */
export async function changePassword(currentPassword: string, newPassword: string, code: string): Promise<PasswordResult> {
  try {
    await api('POST', '/auth/password', { currentPassword, newPassword, code })
    return 'success'
  } catch (error) {
    if (!(error instanceof ApiError)) return 'failed'
    if (error.status === 401) goToSignIn() // the session ran out
    return problems[(error.body as { error?: string } | null)?.error ?? ''] ?? 'failed'
  }
}

/** ISO date and time the password was last set. */
export const loadPasswordChanged = () => api<{ changedAt: string }>('GET', '/auth/password').then(({ changedAt }) => changedAt)
