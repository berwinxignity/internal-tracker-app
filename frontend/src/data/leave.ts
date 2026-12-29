/** Leave, from the backend. It hands the cards over and gives them back on the right day. */
import { api } from '../api'
import { createStore } from './createStore'

export type LeaveReason = '' | 'Holiday' | 'Medical' | 'Personal' | 'Other'

/** A card that someone else does during the leave. */
export interface Handover {
  boardId: string
  cardId: string
  toId: string
  /** The stand-in was already assigned, so keeps the card when it is given back. */
  wasAssigned: boolean
}

export interface Leave {
  tenantId: string
  memberId: string
  /** First and last day, year-month-day. */
  start: string
  end: string
  /** Only for Workspace Admins. Empty: not given. */
  reason: LeaveReason
  /** Chosen stand-in of each card, by card ID. */
  plan: Readonly<Record<string, string>>
  /** Cards that have changed hands. */
  handovers: readonly Handover[]
  shouldGiveBack: boolean
}

/** One for each person, at most. */
export const leaveStore = createStore<readonly Leave[]>([])

export const reloadLeave = async () => leaveStore.set(await api<Leave[]>('GET', '/workspace/leave'))

export async function saveLeave(memberId: string, values: Pick<Leave, 'start' | 'end' | 'reason' | 'plan' | 'shouldGiveBack'>) {
  await api('POST', `/workspace/leave/${memberId}`, values)
}

export async function endLeave(memberId: string) {
  await api('POST', `/workspace/leave/${memberId}/end`)
}
