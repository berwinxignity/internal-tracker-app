/** Personal and workspace settings. Name, picture, notification choices and time zones are saved by the backend. */
import { api } from '../api'
import { setTimeZone } from '../dates'
import { createStore } from './createStore'
import { reloadKanban } from './kanban'
import { platformSettings } from './platformSettings'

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
  /** Other devices that are signed in. */
  otherDevices: readonly string[]
  preferences: readonly NotificationPreference[]
}

const preference = (label: string, email: boolean): NotificationPreference => ({ label, inApp: true, email })

const newProfile: WorkspaceProfile = {
  photo: null,
  timeZone: '',
  otherDevices: [],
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

const putProfile = (key: string, changes: Partial<WorkspaceProfile>) =>
  profileStore.set({ ...profileStore.get(), [key]: { ...getProfile(key), ...changes } })

export function updateProfile(key: string, changes: Partial<WorkspaceProfile>) {
  const { timeZone } = changes
  const isNewZone = timeZone !== undefined && timeZone !== getProfile(key).timeZone
  putProfile(key, changes)
  if (isNewZone) saveTimeZones({ own: timeZone }, key)
}

interface SavedProfile {
  email: string
  photo: string | null
  preferences: Readonly<Record<string, { inApp: boolean; email: boolean }>>
}

/** The signed-in person's picture and notification choices, from the backend. */
export async function reloadProfile(tenantId: string) {
  const saved = await api<SavedProfile>('GET', '/workspace/profile')
  putProfile(toProfileKey(tenantId, saved.email), {
    photo: saved.photo,
    preferences: newProfile.preferences.map((item) => ({ ...item, ...saved.preferences[item.label] })),
  })
}

/** The screen has changed already; if saving fails, what is really saved is shown again. */
export function saveProfileChanges(tenantId: string, changes: { name?: string; photo?: string | null; preference?: NotificationPreference }) {
  return api('PATCH', '/workspace/profile', changes).catch(() => reloadProfile(tenantId).catch(() => undefined))
}

/** Time zone of each workspace. Empty: use the platform default. */
export const workspaceZoneStore = createStore<Readonly<Record<string, string>>>({})

const putWorkspaceZone = (tenantId: string, timeZone: string) =>
  workspaceZoneStore.set({ ...workspaceZoneStore.get(), [tenantId]: timeZone })

export function setWorkspaceZone(tenantId: string, timeZone: string) {
  putWorkspaceZone(tenantId, timeZone)
  saveTimeZones({ workspace: timeZone }, `${tenantId}/`)
}

/** The signed-in person's chosen time zone and the workspace's, from the backend. */
export async function reloadTimeZones(tenantId: string) {
  const saved = await api<{ own: string; workspace: string; email: string }>('GET', '/workspace/time-zone')
  setTimeZone(saved.own || saved.workspace || platformSettings.get().timeZone)
  putProfile(toProfileKey(tenantId, saved.email), { timeZone: saved.own })
  putWorkspaceZone(tenantId, saved.workspace)
}

/** The screen has changed already; if saving fails, what is really saved is shown again. */
function saveTimeZones(changes: { own?: string; workspace?: string }, key: string) {
  const tenantId = key.slice(0, key.indexOf('/'))
  api('PATCH', '/workspace/time-zone', changes)
    .catch(() => reloadTimeZones(tenantId))
    .then(reloadKanban)
    .catch(() => undefined)
}
