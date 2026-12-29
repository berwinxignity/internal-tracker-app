import { api } from '../api'
import { createStore } from './createStore'

export interface PlatformSettings {
  name: string
  /** Picture as a data address, or null for the standard check mark. */
  logo: string | null
  timeZone: string
  auditRetention: '2' | '3' | '5' | '7'
}

export const platformSettings = createStore<PlatformSettings>({
  name: 'Internal Tracker',
  logo: null,
  timeZone: 'Asia/Singapore',
  auditRetention: '2',
})

/** True once the saved settings have arrived. */
export const platformLoaded = createStore(false)

/** Shown before anyone signs in, so it is loaded when the app starts. */
export const loadPlatformSettings = () =>
  api<PlatformSettings>('GET', '/platform').then(
    (saved) => {
      platformSettings.set(saved)
      platformLoaded.set(true)
    },
    () => undefined, // the backend is off: the standard name shows
  )

export const savePlatformSettings = async (next: PlatformSettings) =>
  platformSettings.set(await api<PlatformSettings>('PATCH', '/admin/settings', next))
