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
