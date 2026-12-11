import { useSyncExternalStore } from 'react'
import { notificationStore, preferenceStore } from '../data/adminNotifications'

export type { AdminNotification } from '../data/adminNotifications'

const markAsRead = (id: number) =>
  notificationStore.set(notificationStore.get().map((item) => (item.id === id ? { ...item, isUnread: false } : item)))

const markAllAsRead = () => notificationStore.set(notificationStore.get().map((item) => ({ ...item, isUnread: false })))

export function useAdminNotifications() {
  const notifications = useSyncExternalStore(notificationStore.subscribe, notificationStore.get)
  const unreadCount = notifications.filter((item) => item.isUnread).length
  return { notifications, unreadCount, markAsRead, markAllAsRead }
}

function togglePreference(label: string, channel: 'inApp' | 'email') {
  preferenceStore.set(
    preferenceStore
      .get()
      .map((item) => (item.label === label && !item.isLocked ? { ...item, [channel]: !item[channel] } : item)),
  )
}

export function useNotificationPreferences() {
  const preferences = useSyncExternalStore(preferenceStore.subscribe, preferenceStore.get)
  return { preferences, togglePreference }
}
