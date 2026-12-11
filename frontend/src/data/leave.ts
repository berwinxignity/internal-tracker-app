/** Stand-in for the backend that holds leave. Kept in memory. */
import { addDays, todayIso } from '../dates'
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

const standIn = (cardId: string): Handover => ({
  boardId: 'q4-route-planning',
  cardId,
  toId: 'mei',
  wasAssigned: false,
})

/**
 * One for each person, at most. Finished leave stays in it but is ignored.
 * The backend must hand cards over and give them back when the day comes: this sample
 * only does it at once, for leave that has started or is ended by hand.
 */
export const leaveStore = createStore<readonly Leave[]>([
  {
    tenantId: '1001',
    memberId: 'tom',
    start: addDays(todayIso(), -6),
    end: addDays(todayIso(), 3),
    reason: 'Holiday',
    plan: { 'HF-155': 'mei', 'HF-150': 'mei' },
    handovers: [standIn('HF-155'), standIn('HF-150')],
    shouldGiveBack: false,
  },
])

export function deleteLeave(tenantId: string, memberId: string) {
  leaveStore.set(leaveStore.get().filter((item) => item.tenantId !== tenantId || item.memberId !== memberId))
}

export function setLeave(leave: Leave) {
  deleteLeave(leave.tenantId, leave.memberId)
  leaveStore.set([...leaveStore.get(), leave])
}
