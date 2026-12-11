import { useSyncExternalStore } from 'react'
import { notificationStore, type WorkspaceNotification } from '../data/workspaceNotifications'
import { useBoards } from './useBoards'
import { getKanban, useAllKanbans } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

export type { NotificationKind } from '../data/workspaceNotifications'

const read = (shouldRead: (item: WorkspaceNotification) => boolean) =>
  notificationStore.set(notificationStore.get().map((item) => (shouldRead(item) ? { ...item, isUnread: false } : item)))

function useTenantNotifications() {
  const { tenantId } = useTenant()
  const all = useSyncExternalStore(notificationStore.subscribe, notificationStore.get)
  return all.filter((item) => item.tenantId === tenantId)
}

export const useWorkspaceUnreadCount = () => useTenantNotifications().filter((item) => item.isUnread).length

/** Notifications of the workspace in the address, with the board and card they are about. */
export function useWorkspaceNotifications() {
  const { tenantId } = useTenant()
  const { boards, archived } = useBoards()
  const { members } = usePeople()
  const kanbans = useAllKanbans()

  const notifications = useTenantNotifications().map((item) => {
    const board = [...boards, ...archived].find(({ id }) => id === item.boardId)
    const card = board && getKanban(kanbans, tenantId, board.id).cards.find(({ id }) => id === item.cardId)
    return {
      ...item,
      board,
      card,
      member: members.find(({ id }) => id === item.memberId),
      hasAccess: !item.isLost && board !== undefined && (!item.cardId || card !== undefined),
    }
  })

  return {
    notifications,
    markAsRead: (id: number) => read((item) => item.id === id),
    markAllAsRead: () => read((item) => item.tenantId === tenantId),
  }
}

export type WorkspaceNotificationItem = ReturnType<typeof useWorkspaceNotifications>['notifications'][number]
