import { createStore } from './createStore'

/** Sample notifications from the design. */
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

export const notificationStore = createStore<readonly AdminNotification[]>([
  { id: 1, kind: 'failed', title: 'Invitation failed', body: 'The invitation to ops@kestrel-analytics.co bounced (mailbox not found).', time: '1 Dec, 10:42', linkText: 'Open Kestrel Analytics', workspaceId: 'kestrel-analytics', isUnread: true },
  { id: 2, kind: 'activated', title: 'Client activated', body: 'Halcyon Freight completed onboarding and is now Active.', time: 'Today, 08:52', linkText: 'View workspace', workspaceId: 'halcyon-freight', isUnread: true },
  { id: 3, kind: 'security', title: 'Security alert', body: 'Account m.ellery in Kestrel Analytics was locked after 5 failed sign-ins.', time: 'Yesterday, 18:44', linkText: 'View in Audit Log', isUnread: true },
  { id: 4, kind: 'workspace', title: 'Workspace created', body: 'Jordan Sato created Meridian Studio.', time: 'Today, 09:14', linkText: 'View workspace', workspaceId: 'meridian-studio', isUnread: false },
  { id: 5, kind: 'expired', title: 'Invitation expired', body: 'Bluefin Retail’s invitation expired before it was accepted.', time: '30 Nov, 09:00', linkText: 'Resend invitation', workspaceId: 'bluefin-retail', isUnread: false },
  { id: 6, kind: 'sent', title: 'Invitation sent', body: 'An invitation was sent to admin@orchardpine.com.', time: '1 Dec, 13:20', linkText: 'View workspace', workspaceId: 'orchard-pine', isUnread: false },
])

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
