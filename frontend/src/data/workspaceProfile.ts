/** Stand-in for the backend that holds personal and workspace settings. Kept in memory. */
import { createStore } from './createStore'

export interface NotificationPreference {
  label: string
  inApp: boolean
  email: boolean
}

export interface WorkspaceProfile {
  /** Picture as a data address, or null for initials. */
  photo: string | null
  /** Empty: use the workspace default. */
  timeZone: string
  /** Year-month-day. */
  passwordSet: string
  /** Other devices that are signed in. */
  otherDevices: readonly string[]
  preferences: readonly NotificationPreference[]
}

const preference = (label: string, email: boolean): NotificationPreference => ({ label, inApp: true, email })

const newProfile: WorkspaceProfile = {
  photo: null,
  timeZone: '',
  passwordSet: '2026-11-28',
  otherDevices: ['Safari on iPhone'],
  preferences: [
    preference('Card assigned to me', true),
    preference('Mentioned in a comment', true),
    preference('Card due soon (24 h)', false),
    preference('Card overdue', true),
    preference('High priority change', false),
    preference('Comment on my card', false),
    preference('Reply to my comment', false),
    preference('Board access granted/removed', false),
    preference('Board created/updated/archived', false),
    preference('Card reminder', true),
    preference('Leave set for me', true),
    preference('Cards handed over to me', true),
    preference('Cards given back to me', false),
  ],
}

/** By workspace and email. */
export const profileStore = createStore<Readonly<Record<string, WorkspaceProfile>>>({})

export const toProfileKey = (tenantId: string, email: string) => `${tenantId}/${email}`
export const getProfile = (key: string) => profileStore.get()[key] ?? newProfile

export const updateProfile = (key: string, changes: Partial<WorkspaceProfile>) =>
  profileStore.set({ ...profileStore.get(), [key]: { ...getProfile(key), ...changes } })

/** Time zone of each workspace. Empty: use the platform default. */
export const workspaceZoneStore = createStore<Readonly<Record<string, string>>>({ '1001': 'Asia/Singapore' })

export const setWorkspaceZone = (tenantId: string, timeZone: string) =>
  workspaceZoneStore.set({ ...workspaceZoneStore.get(), [tenantId]: timeZone })
