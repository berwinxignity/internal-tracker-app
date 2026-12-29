/** A Workspace Admin's notifications, from the backend (the last 90 days). Users only get emails. */
import { api } from '../api'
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

export const reloadNotifications = async () =>
  notificationStore.set(await api<WorkspaceNotification[]>('GET', '/workspace/notifications'))

/** No id: all of them. */
export function markRead(id?: number) {
  notificationStore.set(notificationStore.get().map((item) => (id === undefined || item.id === id ? { ...item, isUnread: false } : item)))
  void api('POST', '/workspace/notifications/read', { id }).catch(() => reloadNotifications())
}
