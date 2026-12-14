/** Notifications of a workspace person. Kept in memory; the backend deletes them after 90 days. */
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

/** Newest first. */
export const notificationStore = createStore<readonly WorkspaceNotification[]>([])

export function addNotification(values: Omit<WorkspaceNotification, 'id' | 'time' | 'isUnread'>) {
  const all = notificationStore.get()
  const id = Math.max(0, ...all.map((item) => item.id)) + 1
  notificationStore.set([{ ...values, id, time: new Date().toISOString(), isUnread: true }, ...all])
}
