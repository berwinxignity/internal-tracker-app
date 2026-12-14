import { forgetDevice } from './adminDevices'

/** Stand-in for the admin users backend. Kept in memory; changes disappear on refresh. */
export interface AdminUser {
  name: string
  email: string
  status: 'Active' | 'Invited' | 'Inactive'
  /** Year-month-day the authenticator was set up, or null. */
  mfaSince: string | null
  lastSignIn: string | null
}

let users: readonly AdminUser[] = []

const listeners = new Set<() => void>()

export function subscribeToAdminUsers(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const getAdminUsers = () => users

function save(next: readonly AdminUser[]) {
  users = next
  listeners.forEach((listener) => listener())
}

function change(email: string, changes: Partial<AdminUser>) {
  save(users.map((user) => (user.email === email ? { ...user, ...changes } : user)))
}

export function inviteAdmin(name: string, email: string) {
  save([...users, { name, email, status: 'Invited', mfaSince: null, lastSignIn: null }])
}

export const revokeAdminInvitation = (email: string) => save(users.filter((user) => user.email !== email))

/** The last active admin cannot be deactivated. */
export function deactivateAdmin(email: string) {
  if (users.some((user) => user.status === 'Active' && user.email !== email)) change(email, { status: 'Inactive' })
}

export const reactivateAdmin = (email: string) => change(email, { status: 'Active' })

/** The admin must set up the authenticator again at the next sign-in. */
export function resetAdminMfa(email: string) {
  forgetDevice(email)
  change(email, { mfaSince: null })
}

export const renameAdmin = (email: string, name: string) => change(email, { name })
