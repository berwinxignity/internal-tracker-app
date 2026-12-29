/** Profile of the signed-in admin. */
import { api } from '../api'
import { createStore } from './createStore'

export interface AdminProfile {
  /** Picture as a data address, or null for initials. */
  photo: string | null
  /** Empty: use the platform default. */
  timeZone: string
  mfaSince: string
  unusedRecoveryCodes: number
}

export const adminProfile = createStore<AdminProfile>({ photo: null, timeZone: '', mfaSince: '', unusedRecoveryCodes: 0 })

export const reloadAdminProfile = () =>
  api<AdminProfile>('GET', '/admin/profile').then(adminProfile.set, () => undefined)

export async function saveAdminProfile(changes: { name: string; photo: string | null; timeZone: string }) {
  await api('PATCH', '/admin/profile', changes)
  adminProfile.set({ ...adminProfile.get(), photo: changes.photo, timeZone: changes.timeZone })
}
