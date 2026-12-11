import { useSyncExternalStore } from 'react'
import { renamePerson } from '../data/cardDetails'
import * as auth from '../data/workspaceAuth'
import * as data from '../data/workspaceProfile'
import { todayIso } from '../dates'
import { useRecordEvent } from './useAuditLog'
import { usePlatformSettings } from './usePlatformSettings'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

/** Profile, security and notification choices of the signed-in person. */
export function useWorkspaceProfile() {
  const { tenantId, workspace } = useTenant()
  const { session } = useWorkspaceSession()
  const record = useRecordEvent()
  useSyncExternalStore(data.profileStore.subscribe, data.profileStore.get)
  const email = session?.email ?? ''
  const key = data.toProfileKey(tenantId, email)
  const profile = data.getProfile(key)
  const update = (changes: Partial<data.WorkspaceProfile>) => data.updateProfile(key, changes)
  const recordOwn = (name: string, id: string, change: string) =>
    record({ name, id, category: 'Account settings', target: 'Own account', change })

  return {
    profile,
    setupKey: auth.getInvitation(workspace).setupKey,
    qrPath: auth.getInvitation(workspace).qrPath,
    verifyCode: auth.verifyCode,

    saveProfile(name: string, changes: Pick<data.WorkspaceProfile, 'photo' | 'timeZone'>) {
      if (session && name !== session.name) {
        renamePerson(tenantId, session.name, name)
        auth.rename(name)
      }
      update(changes)
      recordOwn('Profile updated', 'account.profile_updated', 'Profile details changed')
    },

    isPasswordAllowed(password: string, current: string) {
      const { longEnough, notBreached, notPersonal } = auth.getPasswordChecks(password, [email])
      return longEnough && notBreached && notPersonal && password !== current
    },

    async changePassword(current: string, next: string, code: string) {
      const result = await auth.changePassword(tenantId, email, current, next, code)
      if (result === 'success') {
        update({ passwordSet: todayIso() })
        recordOwn('Password changed', 'auth.password_changed', 'Password changed')
      }
      return result
    },

    replaceDevice: () => recordOwn('Authenticator replaced', 'auth.mfa_replaced', 'New device enrolled'),

    signOutOthers() {
      update({ otherDevices: [] })
      recordOwn('Other sessions signed out', 'auth.sessions_revoked', 'Other sessions ended')
    },

    togglePreference: (label: string, channel: 'inApp' | 'email') =>
      update({
        preferences: profile.preferences.map((item) =>
          item.label === label ? { ...item, [channel]: !item[channel] } : item,
        ),
      }),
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
