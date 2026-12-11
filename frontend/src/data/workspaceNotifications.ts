/** Sample notifications of the Workspace Admin. Kept in memory; the backend deletes them after 90 days. */
import { createStore } from './createStore'

export type NotificationKind =
  | 'mentioned'
  | 'overdue'
  | 'assigned'
  | 'highPriority'
  | 'dueSoon'
  | 'access'
  | 'commented'
  | 'reminder'
  | 'handedOver'

export interface WorkspaceNotification {
  id: number
  tenantId: string
  kind: NotificationKind
  /** ISO date and time. */
  time: string
  boardId: string
  cardId?: string
  /** Who caused it. Not set for automatic ones. */
  memberId?: string
  isUnread: boolean
  /** The backend found that the person can no longer see the board. */
  isLost?: boolean
}

type Sample = Omit<WorkspaceNotification, 'id' | 'tenantId' | 'time'> & { hours: number }

// Newest first. Times count back from now, so there is always something under Today.
const samples: Sample[] = [
  { hours: 1, kind: 'highPriority', boardId: 'q4-route-planning', cardId: 'HF-146', isUnread: true },
  { hours: 3, kind: 'mentioned', boardId: 'q4-route-planning', cardId: 'HF-146', memberId: 'tom', isUnread: true },
  { hours: 9, kind: 'overdue', boardId: 'q4-route-planning', cardId: 'HF-128', isUnread: true },
  { hours: 17, kind: 'assigned', boardId: 'compliance-2027', cardId: 'HF-157', memberId: 'mei', isUnread: true },
  { hours: 56, kind: 'reminder', boardId: 'q4-route-planning', cardId: 'HF-128', isUnread: false },
  { hours: 72, kind: 'dueSoon', boardId: 'warehouse-ops', cardId: 'HF-141', isUnread: false },
  { hours: 91, kind: 'access', boardId: 'fleet-maintenance', isUnread: false },
  { hours: 118, kind: 'commented', boardId: 'office-move', memberId: 'ravi', isUnread: false, isLost: true },
]

const HOUR_MS = 60 * 60 * 1000

/** Only the sample workspace has notifications. */
export const notificationStore = createStore<readonly WorkspaceNotification[]>(
  samples.map(({ hours, ...sample }, index) => ({
    ...sample,
    id: index + 1,
    tenantId: '1001',
    time: new Date(Date.now() - hours * HOUR_MS).toISOString(),
  })),
)

export function addNotification(values: Omit<WorkspaceNotification, 'id' | 'time' | 'isUnread'>) {
  const all = notificationStore.get()
  const id = Math.max(0, ...all.map((item) => item.id)) + 1
  notificationStore.set([{ ...values, id, time: new Date().toISOString(), isUnread: true }, ...all])
}
