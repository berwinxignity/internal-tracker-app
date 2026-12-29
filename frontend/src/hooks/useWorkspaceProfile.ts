import { useSyncExternalStore } from 'react'
import { renamePerson } from '../data/cardDetails'
import { changePassword } from '../data/password'
import { getPasswordChecks } from '../data/passwordRules'
import * as auth from '../data/workspaceAuth'
import * as data from '../data/workspaceProfile'
import { useRecordEvent } from './useAuditLog'
import { usePlatformSettings } from './usePlatformSettings'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

/** Profile, security and notification choices of the signed-in person. */
export function useWorkspaceProfile() {
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  useSyncExternalStore(data.profileStore.subscribe, data.profileStore.get)
  const email = session?.email ?? ''
  const key = data.toProfileKey(tenantId, email)
  const profile = data.getProfile(key)
  const update = (changes: Partial<data.WorkspaceProfile>) => data.updateProfile(key, changes)

  return {
    profile,

    saveProfile(name: string, changes: Pick<data.WorkspaceProfile, 'photo' | 'timeZone'>) {
      const isRenamed = session !== null && name !== session.name
      const isNewPhoto = changes.photo !== profile.photo
      if (session && isRenamed) {
        renamePerson(tenantId, session.name, name)
        auth.rename(name)
      }
      update(changes)
      // The time zone is saved by update; the backend writes the Activity Log line for the rest.
      if (isRenamed || isNewPhoto) {
        return data.saveProfileChanges(tenantId, { ...(isRenamed && { name }), ...(isNewPhoto && { photo: changes.photo }) })
      }
    },

    isPasswordAllowed(password: string, current: string) {
      const { longEnough, notBreached, notPersonal } = getPasswordChecks(password, [email])
      return longEnough && notBreached && notPersonal && password !== current
    },

    changePassword,

    togglePreference(label: string, channel: 'inApp' | 'email') {
      const current = profile.preferences.find((item) => item.label === label)
      if (!current) return
      const preference = { ...current, [channel]: !current[channel] }
      update({ preferences: profile.preferences.map((item) => (item.label === label ? preference : item)) })
      void data.saveProfileChanges(tenantId, { preference })
    },
  }
}

/** Settings for everyone in the workspace. */
export function useWorkspaceSettings() {
  const { tenantId, workspace } = useTenant()
  const { settings } = usePlatformSettings()
  const record = useRecordEvent()
  const zones = useSyncExternalStore(data.workspaceZoneStore.subscribe, data.workspaceZoneStore.get)
  const timeZone = zones[tenantId] ?? ''

  return {
    /** Empty: the platform default. */
    timeZone,
    platformTimeZone: settings.timeZone,
    saveTimeZone(next: string) {
      if (next === timeZone) return
      const zoneName = (zone: string) => zone || 'Platform default'
      data.setWorkspaceZone(tenantId, next)
      record({
        name: 'Settings updated',
        id: 'workspace.settings_updated',
        category: 'Workspaces',
        target: workspace?.workspaceName ?? '',
        change: `${zoneName(timeZone)} → ${zoneName(next)}`,
      })
    },
  }
}
