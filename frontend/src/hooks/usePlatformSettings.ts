import { useSyncExternalStore } from 'react'
import { platformSettings } from '../data/platformSettings'

export type { PlatformSettings } from '../data/platformSettings'

export function usePlatformSettings() {
  const settings = useSyncExternalStore(platformSettings.subscribe, platformSettings.get)
  return { settings, saveSettings: platformSettings.set }
}
