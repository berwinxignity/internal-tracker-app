import { api } from '../api'
import { createStore } from './createStore'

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
  /** This record's link in the tamper-evident chain. Only records from the backend have one. */
  hash?: string
}

const NONE = '—'

/** Newest first. */
export const auditStore = createStore<readonly AuditEvent[]>([])

export type NewAuditEvent = Omit<AuditEvent, 'seq' | 'time' | 'ip' | 'userAgent' | 'hash'>

/** The backend must do this itself: a browser can be made to lie, and does not know its IP address. */
export function addAuditEvent(event: NewAuditEvent) {
  const events = auditStore.get()
  const seq = (events[0]?.seq ?? 0) + 1
  auditStore.set([{ ...event, seq, time: Date.now(), ip: NONE, userAgent: NONE }, ...events])
}

/** The log of the signed-in client's workspace, newest first. The backend writes it. */
export const loadWorkspaceActivity = () => api<readonly AuditEvent[]>('GET', '/workspace/activity')

/** The last integrity check of the chain: when it ran and whether every log passed. */
export interface AuditCheck {
  time: number
  ok: boolean
}

export interface PlatformAudit {
  events: readonly AuditEvent[]
  check: AuditCheck | null
}

/** Platform actions and every client's activity, for the Platform Admin Audit Log. */
export const loadPlatformAudit = () => api<PlatformAudit>('GET', '/admin/audit')

export const recordAuditExport = (count: number) => api('POST', '/admin/audit/exported', { count })
