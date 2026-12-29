import { useSyncExternalStore } from 'react'
import { markAdminNotificationsRead, notificationStore, preferenceStore, toggleAdminPreference } from '../data/adminNotifications'

export type { AdminNotification } from '../data/adminNotifications'

export function useAdminNotifications() {
  const notifications = useSyncExternalStore(notificationStore.subscribe, notificationStore.get)
  const unreadCount = notifications.filter((item) => item.isUnread).length
  return {
    notifications,
    unreadCount,
    markAsRead: (id: number) => markAdminNotificationsRead(id),
    markAllAsRead: () => markAdminNotificationsRead(),
  }
}

export function useNotificationPreferences() {
  const preferences = useSyncExternalStore(preferenceStore.subscribe, preferenceStore.get)
  return { preferences, togglePreference: toggleAdminPreference }
}
