import { createStore } from './createStore'

/** Sample audit events. The first ten are from the design; the rest are invented to fill several pages. */
export type AuditCategory =
  | 'Sign-in & passwords'
  | 'Platform'
  | 'Workspaces'
  | 'Invitations'
  | 'People'
  | 'Boards & stages'
  | 'Card activity'
  | 'Account settings'

export interface AuditEvent {
  /** Record number. */
  seq: number
  /** Milliseconds since 1970, as from Date.now(). */
  time: number
  name: string
  id: string
  category: AuditCategory
  actor: string
  email: string
  workspace: string
  target: string
  change: string
  ip: string
  userAgent: string
}

type Sample = Omit<AuditEvent, 'seq' | 'time' | 'userAgent'>

const NONE = '—'
const PLATFORM = 'Platform-wide'
const alex = { actor: 'Alex Morgan', email: 'alex.morgan@tracker-admin.io', ip: '10.24.8.4' }
const jordan = { actor: 'Jordan Sato', email: 'jordan.sato@tracker-admin.io', ip: '10.24.8.17' }
const system = { actor: 'System', email: NONE, ip: NONE }
const lena = { actor: 'Lena Okafor', email: 'pm@halcyonfreight.com', ip: '84.12.201.6', workspace: 'Halcyon Freight' }
const priya = { actor: 'Priya Desai', email: 'priya@brightpathclinics.org', ip: '91.8.44.120', workspace: 'Brightpath Ops' }
const nate = { actor: 'Nate Huang', email: 'nate@torrentlabs.io', ip: '72.14.9.88', workspace: 'Torrent Labs' }

const designSamples: (Sample & { at: string })[] = [
  { at: '2026-12-02T09:14:07', name: 'Workspace created', id: 'workspace.created', category: 'Workspaces', ...jordan, workspace: PLATFORM, target: 'Meridian Studio', change: 'Status → Pending' },
  { at: '2026-12-02T09:14:06', name: 'Invitation sent', id: 'invitation.sent', category: 'Invitations', ...jordan, workspace: 'Meridian Studio', target: 'hello@meridianstudio.design', change: 'Expires in 72 h' },
  { at: '2026-12-02T08:57:41', name: 'Card moved', id: 'card.moved', category: 'Card activity', ...lena, target: 'HF-142 · Route audit Q4', change: 'In Progress → Done' },
  { at: '2026-12-02T08:52:10', name: 'Client activated', id: 'organization.activated', category: 'Workspaces', ...system, workspace: 'Halcyon Freight', target: 'Halcyon Freight', change: 'Pending → Active' },
  { at: '2026-12-02T08:31:55', name: 'Board access granted', id: 'board_access.granted', category: 'People', ...priya, target: 'Tom Briggs → Clinic Rollout', change: 'Access granted' },
  { at: '2026-12-02T08:02:19', name: 'Signed in', id: 'auth.login_succeeded', category: 'Sign-in & passwords', ...alex, workspace: PLATFORM, target: 'Own account', change: 'MFA: authenticator code' },
  { at: '2026-12-01T18:40:02', name: 'Sign-in failed', id: 'auth.login_failed', category: 'Sign-in & passwords', actor: 'Unknown', email: 'User ID: m.ellery', workspace: 'Kestrel Analytics', target: 'User ID m.ellery', change: 'Wrong password (2 of 5)', ip: '203.0.113.52' },
  { at: '2026-12-01T16:12:44', name: 'Board archived', id: 'board.archived', category: 'Boards & stages', ...nate, target: 'Beta Launch 2025', change: 'Active → Archived' },
  { at: '2026-12-01T11:05:30', name: 'Settings updated', id: 'platform.settings_updated', category: 'Platform', ...alex, workspace: PLATFORM, target: 'Default timezone', change: 'UTC → Asia/Singapore' },
  { at: '2026-12-01T10:42:16', name: 'Invitation delivery failed', id: 'invitation.delivery_failed', category: 'Invitations', ...system, workspace: 'Kestrel Analytics', target: 'ops@kestrel-analytics.co', change: '550 mailbox not found' },
]

const extraSamples: Sample[] = [
  { name: 'Signed in', id: 'auth.login_succeeded', category: 'Sign-in & passwords', ...lena, target: 'Own account', change: 'MFA: authenticator code' },
  { name: 'Card moved', id: 'card.moved', category: 'Card activity', ...nate, target: 'TL-31 · Sensor calibration', change: 'To Do → In Progress' },
  { name: 'Board access granted', id: 'board_access.granted', category: 'People', ...lena, target: 'Carl Webb → Freight Planning', change: 'Access granted' },
  { name: 'Workspace details edited', id: 'workspace.updated', category: 'Workspaces', ...jordan, workspace: 'Halcyon Freight', target: 'Halcyon Freight', change: 'Phone' },
  { name: 'Invitation sent', id: 'invitation.sent', category: 'Invitations', ...lena, target: 'dana@halcyonfreight.com', change: 'Expires in 72 h' },
  { name: 'Card created', id: 'card.created', category: 'Card activity', ...lena, target: 'HF-158 · Draft peak-week staffing plan', change: 'Q4 Route Planning' },
  { name: 'Profile updated', id: 'account.profile_updated', category: 'Account settings', ...priya, target: 'Own account', change: 'Display name changed' },
  { name: 'Signed in', id: 'auth.login_succeeded', category: 'Sign-in & passwords', ...jordan, workspace: PLATFORM, target: 'Own account', change: 'MFA: authenticator code' },
  { name: 'Board created', id: 'board.created', category: 'Boards & stages', ...priya, target: 'Staff Rota', change: 'Board created' },
  { name: 'Invitation sent', id: 'invitation.sent', category: 'Invitations', ...nate, target: 'sam@torrentlabs.io', change: 'Expires in 72 h' },
]

const NEWEST_SAMPLE = new Date('2026-12-02T09:14:07').getTime()
const MINUTE = 60_000
const FIRST_SEQ = 1284
const EXTRA_COUNT = 110

// Sample times count back from now, so "Today" and "Last 30 days" always have something to show.
const newest = Date.now() - 5 * MINUTE

const sampleEvents: readonly AuditEvent[] = [
  ...designSamples.map(({ at, ...sample }) => ({ ...sample, time: newest - (NEWEST_SAMPLE - new Date(at).getTime()) })),
  ...Array.from({ length: EXTRA_COUNT }).flatMap((_, index) => {
    const sample = extraSamples[index % extraSamples.length]
    return sample ? [{ ...sample, time: newest - 24 * 60 * MINUTE - index * 547 * MINUTE }] : []
  }),
].map((event, index) => ({
  ...event,
  seq: FIRST_SEQ - index,
  userAgent: event.actor === 'System' ? NONE : 'Edge 131 · Windows 11',
}))

/** Newest first. */
export const auditStore = createStore(sampleEvents)

export type NewAuditEvent = Omit<AuditEvent, 'seq' | 'time' | 'ip' | 'userAgent'>

/** The backend must do this itself: a browser can be made to lie, and does not know its IP address. */
export function addAuditEvent(event: NewAuditEvent) {
  const events = auditStore.get()
  const seq = (events[0]?.seq ?? 0) + 1
  auditStore.set([{ ...event, seq, time: Date.now(), ip: NONE, userAgent: NONE }, ...events])
}

const platformEmails: readonly string[] = [alex.email, jordan.email]

/** What a client may see: its own events, without the names of Platform Admins. */
export const toWorkspaceView = (events: readonly AuditEvent[], workspace: string) =>
  events
    .filter((event) => event.workspace === workspace)
    .map((event) =>
      platformEmails.includes(event.email)
        ? { ...event, actor: 'Platform Administrator', email: NONE, ip: NONE, userAgent: NONE }
        : event,
    )
