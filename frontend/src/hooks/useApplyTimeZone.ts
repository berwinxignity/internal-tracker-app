import { useLayoutEffect, useSyncExternalStore } from 'react'
import { getProfile, profileStore, toProfileKey, workspaceZoneStore } from '../data/workspaceProfile'
import { setTimeZone } from '../dates'
import { usePlatformSettings } from './usePlatformSettings'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

/** Shows all dates in the chosen time zone: the person's own, else the workspace's, else the platform's. */
export function useApplyTimeZone() {
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  const { settings } = usePlatformSettings()
  useSyncExternalStore(profileStore.subscribe, profileStore.get)
  const zones = useSyncExternalStore(workspaceZoneStore.subscribe, workspaceZoneStore.get)
  const zone = getProfile(toProfileKey(tenantId, session?.email ?? '')).timeZone || zones[tenantId] || settings.timeZone

  // Now, so the pages inside already use it, and again after the clean-up of an earlier run.
  setTimeZone(zone)
  useLayoutEffect(() => {
    setTimeZone(zone)
    return () => setTimeZone(undefined)
  }, [zone])
}
