import { api } from '../api'
import { timeAgo } from '../dates'
import { createStore } from './createStore'

/** Notifications of the Platform Admin. */
export interface AdminNotification {
  id: number
  kind: 'failed' | 'activated' | 'security' | 'workspace' | 'expired' | 'sent'
  title: string
  body: string
  time: string
  linkText: string
  /** Where the link goes: a workspace id, or the audit log. */
  workspaceId?: string
  isUnread: boolean
}

export interface NotificationPreference {
  label: string
  description: string
  inApp: boolean
  email: boolean
  /** Always on. */
  isLocked?: boolean
}

export const notificationStore = createStore<readonly AdminNotification[]>([])

export const preferenceStore = createStore<readonly NotificationPreference[]>([
  { label: 'Workspace Created', description: 'A workspace has been created.', inApp: true, email: false },
  { label: 'Invitation Sent', description: 'A client invitation has been sent.', inApp: true, email: false },
  { label: 'Invitation Failed', description: 'Invitation email delivery failed.', inApp: true, email: true },
  { label: 'Invitation Expired', description: 'An invitation expired before acceptance.', inApp: true, email: true },
  { label: 'Client Activated', description: 'A client completed onboarding.', inApp: true, email: false },
  { label: 'Workspace Deactivated / Reactivated', description: 'A workspace changed status.', inApp: true, email: false },
  { label: 'Login Alerts', description: 'Sign-in to your account from a new device or IP.', inApp: true, email: true },
  { label: 'Security Alerts', description: 'Integrity failures, MFA resets, lockouts, role changes.', inApp: true, email: true, isLocked: true },
])

interface Saved {
  notifications: AdminNotification[]
  preferences: Pick<NotificationPreference, 'label' | 'inApp' | 'email'>[]
}

export async function reloadAdminNotifications() {
  const saved = await api<Saved>('GET', '/admin/notifications').catch(() => null)
  if (!saved) return
  notificationStore.set(saved.notifications.map((item) => ({ ...item, time: timeAgo(item.time) })))
  preferenceStore.set(preferenceStore.get().map((item) => ({ ...item, ...saved.preferences.find(({ label }) => label === item.label) })))
}

/** No id: all of them. The screen changes first; a failed save shows what is really saved. */
export function markAdminNotificationsRead(id?: number) {
  notificationStore.set(notificationStore.get().map((item) => (id === undefined || item.id === id ? { ...item, isUnread: false } : item)))
  void api('POST', '/admin/notifications/read', { id }).catch(reloadAdminNotifications)
}

export function toggleAdminPreference(label: string, channel: 'inApp' | 'email') {
  const current = preferenceStore.get().find((item) => item.label === label)
  if (!current || current.isLocked) return
  const next = { ...current, [channel]: !current[channel] }
  preferenceStore.set(preferenceStore.get().map((item) => (item.label === label ? next : item)))
  void api('PATCH', '/admin/notifications/preferences', { label, inApp: next.inApp, email: next.email }).catch(reloadAdminNotifications)
}
