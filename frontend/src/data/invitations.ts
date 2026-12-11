/** Stand-in for the backend that invites people to a workspace. Kept in memory. */
import { createStore } from './createStore'
import type { Member } from './people'

const HOUR_MS = 60 * 60 * 1000
/** An invitation link works this long. */
export const LINK_HOURS = 72
export const MAX_RESENDS_PER_DAY = 5

export interface Invitation {
  id: number
  tenantId: string
  email: string
  /** Empty when the admin did not fill it in. */
  name: string
  role: Member['role']
  boardIds: readonly string[]
  /** "Expired" is not stored: it follows from the time it was sent. */
  status: 'Pending' | 'Accepted' | 'Revoked'
  sentAt: string
  resentAt: readonly string[]
  hasFailed: boolean
  revokedBy?: string
}

const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS).toISOString()

type Sample = Pick<Invitation, 'email' | 'boardIds' | 'status'> & Partial<Invitation> & { hours: number }

const samples: Sample[] = [
  { email: 'olu@halcyonfreight.com', boardIds: ['warehouse-ops'], status: 'Pending', hours: 22.5 },
  { email: 'h.tan@halcyonfreight.com', boardIds: [], status: 'Pending', hours: 24, hasFailed: true },
  {
    email: 'ravi@halcyonfreight.com',
    name: 'Ravi Shah',
    boardIds: ['warehouse-ops', 'fleet-maintenance'],
    status: 'Accepted',
    hours: 190,
  },
  { email: 'g.lim@halcyonfreight.com', boardIds: ['fleet-maintenance'], status: 'Pending', hours: 290 },
  { email: 'contractor@freightpro.io', boardIds: [], status: 'Revoked', hours: 310, revokedBy: 'Lena Okafor' },
]

let nextId = 1

/** Newest first. */
export const invitationStore = createStore<readonly Invitation[]>(
  samples.map(({ hours, ...sample }) => ({
    id: nextId++,
    tenantId: '1001',
    name: '',
    role: 'User',
    sentAt: hoursAgo(hours),
    resentAt: [],
    hasFailed: false,
    ...sample,
  })),
)

export const getHoursLeft = ({ sentAt }: Invitation) => LINK_HOURS - (Date.now() - Date.parse(sentAt)) / HOUR_MS

export type NewInvitation = Pick<Invitation, 'email' | 'name' | 'role' | 'boardIds'>

export function addInvitation(tenantId: string, values: NewInvitation) {
  const invitation: Invitation = {
    ...values,
    id: nextId++,
    tenantId,
    status: 'Pending',
    sentAt: new Date().toISOString(),
    resentAt: [],
    hasFailed: false,
  }
  invitationStore.set([invitation, ...invitationStore.get()])
}

function change(id: number, getChanges: (invitation: Invitation) => Partial<Invitation>) {
  invitationStore.set(
    invitationStore.get().map((item) => (item.id === id ? { ...item, ...getChanges(item) } : item)),
  )
}

/** The previous link stops working. Returns false when it was sent too often today. */
export function resendInvitation(id: number) {
  const invitation = invitationStore.get().find((item) => item.id === id)
  const recent = invitation?.resentAt.filter((time) => time > hoursAgo(24)) ?? []
  if (recent.length >= MAX_RESENDS_PER_DAY) return false
  const now = new Date().toISOString()
  change(id, () => ({ sentAt: now, resentAt: [...recent, now], hasFailed: false }))
  return true
}

export const acceptInvitation = (id: number, name: string) => change(id, () => ({ status: 'Accepted', name }))

export const revokeInvitation = (id: number, revokedBy: string) => change(id, () => ({ status: 'Revoked', revokedBy }))
