import { useSyncExternalStore } from 'react'
import { platformLoaded, platformSettings, savePlatformSettings } from '../data/platformSettings'

export type { PlatformSettings } from '../data/platformSettings'

export function usePlatformSettings() {
  const settings = useSyncExternalStore(platformSettings.subscribe, platformSettings.get)
  const isLoaded = useSyncExternalStore(platformLoaded.subscribe, platformLoaded.get)
  return { settings, isLoaded, saveSettings: savePlatformSettings }
}
