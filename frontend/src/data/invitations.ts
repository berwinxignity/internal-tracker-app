/** Invitations of the signed-in admin's workspace, from the backend. */
import { api } from '../api'
import { createStore } from './createStore'
import type { Member } from './people'

const HOUR_MS = 60 * 60 * 1000
/** An invitation link works this long. */
export const LINK_HOURS = 72

export interface Invitation {
  id: string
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

/** Newest first. */
export const invitationStore = createStore<readonly Invitation[]>([])

export const getHoursLeft = ({ sentAt }: Invitation) => LINK_HOURS - (Date.now() - Date.parse(sentAt)) / HOUR_MS

export type NewInvitation = Pick<Invitation, 'email' | 'name' | 'role' | 'boardIds'>

/** A User gets "not allowed" here and keeps an empty list. */
export const reloadInvitations = async () => invitationStore.set(await api<Invitation[]>('GET', '/workspace/invitations'))

export async function addInvitation(values: NewInvitation) {
  await api('POST', '/workspace/invitations', values)
  await reloadInvitations()
}

/** The previous link stops working. */
export async function resendInvitation(id: string) {
  await api('POST', `/workspace/invitations/${id}/resend`)
  await reloadInvitations()
}

export async function revokeInvitation(id: string) {
  await api('POST', `/workspace/invitations/${id}/revoke`)
  await reloadInvitations()
}
