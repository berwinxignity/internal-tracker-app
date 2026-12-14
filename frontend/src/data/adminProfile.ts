import { createStore } from './createStore'

/** Profile of the signed-in admin. The name is kept in the session. Not connected to the backend yet. */
export interface AdminDevice {
  id: string
  name: string
  kind: 'computer' | 'phone'
  detail: string
  isCurrent: boolean
}

export interface AdminProfile {
  /** Picture as a data address, or null for initials. */
  photo: string | null
  /** Empty: use the platform default. */
  timeZone: string
  passwordChanged: string
  mfaSince: string
  unusedRecoveryCodes: number
  devices: readonly AdminDevice[]
}

export const adminProfile = createStore<AdminProfile>({
  photo: null,
  timeZone: '',
  passwordChanged: 'not recorded yet',
  mfaSince: new Date().toISOString().slice(0, 10),
  unusedRecoveryCodes: 10,
  devices: [],
})
