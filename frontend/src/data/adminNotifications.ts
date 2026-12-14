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
