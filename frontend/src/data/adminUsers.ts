import { api, ApiError } from '../api'
import { todayIso, toDay } from '../dates'
import { formatDate } from '../formatDate'
import { createStore } from './createStore'

/**
 * The Platform Admins, saved through the backend. After an action the list is read again, so the screen shows
 * what was really saved.
 */
export interface AdminUser {
  name: string
  email: string
  status: 'Active' | 'Invited' | 'Inactive'
  /** Year-month-day the authenticator was set up, or null. */
  mfaSince: string | null
  lastSignIn: string | null
}

export const adminUsersStore = createStore<readonly AdminUser[]>([])

/** "09:14" today, else the day. */
function when(time: number): string {
  const iso = new Date(time).toISOString()
  if (toDay(iso) !== todayIso()) return formatDate(toDay(iso))
  return new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export async function loadAdminUsers(): Promise<void> {
  const rows = await api<(Omit<AdminUser, 'lastSignIn'> & { lastSignIn: number | null })[]>('GET', '/admin/users')
  adminUsersStore.set(rows.map((row) => ({ ...row, lastSignIn: row.lastSignIn === null ? null : when(row.lastSignIn) })))
}

/** 'no_mail': saved, but the email did not go out. 'failed': not saved (a message is already on screen). */
export type ActionResult = 'done' | 'no_mail' | 'failed' | 'email_used'

export async function adminUserAction(
  action: 'invite' | 'resend' | 'revoke' | 'deactivate' | 'reactivate' | 'reset-mfa',
  body: { email: string; name?: string },
): Promise<ActionResult> {
  let result: ActionResult
  try {
    const { mail } = await api<{ mail?: 'sent' | 'failed' | 'not_configured' }>('POST', `/admin/users/${action}`, body)
    result = mail && mail !== 'sent' ? 'no_mail' : 'done'
  } catch (error) {
    result = error instanceof ApiError && error.status === 409 ? 'email_used' : 'failed'
  }
  await loadAdminUsers().catch(() => undefined)
  return result
}
