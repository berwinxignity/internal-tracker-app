import { createStore } from './createStore'

/** Sample profile of the signed-in admin. The name is kept in the session. */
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
  passwordChanged: '3 months ago',
  mfaSince: '2026-01-14',
  unusedRecoveryCodes: 7,
  devices: [
    { id: 'edge', name: 'Edge on Windows', kind: 'computer', detail: 'Singapore · 10.24.8.4 · active now', isCurrent: true },
    { id: 'safari', name: 'Safari on iPhone', kind: 'phone', detail: 'Singapore · 10.24.9.31 · 2 hours ago', isCurrent: false },
  ],
})
