import type { NotificationKind } from '../hooks/useWorkspaceNotifications'

/** What happened, with the name of the person who did it and of the board. */
const messages: Record<NotificationKind, (person: string, board: string) => string> = {
  mentioned: (person) => `${person} mentioned you in a comment`,
  assigned: (person) => `${person} assigned you a card`,
  commented: (person) => `${person} commented on a card`,
  overdue: () => 'A card assigned to you is overdue',
  highPriority: () => 'A card you’re assigned to was raised to High priority',
  dueSoon: () => 'Due in 24 hours',
  reminder: () => 'Reminder: a card assigned to you needs attention',
  handedOver: (person) => `A card of ${person} was handed over to you while they are on leave`,
  access: (_, board) => `You were given access to ${board}`,
}

export const workspaceNotifications = {
  title: 'Notifications',
  intro: 'Updates on boards and cards you have access to.',
  preferences: 'Preferences',
  markAll: 'Mark all as read',
  markOne: 'Mark as read',
  unread: 'Unread',
  tabs: { all: 'All', unread: 'Unread', read: 'Read' },
  today: 'Today',
  earlier: 'Earlier',
  yesterday: (time: string) => `Yesterday ${time}`,
  archived: (board: string) => `${board} (archived)`,
  formerMember: 'A former member',
  deletedBoard: 'Deleted board',
  noAccess: 'You no longer have access to this item',
  empty: {
    all: 'No notifications yet. Mentions, cards assigned to you and due-date reminders appear here.',
    unread: 'You’re all caught up. New notifications appear here.',
    read: 'Notifications you have read appear here.',
  },
  emptyLink: 'Choose what you’re notified about',
  messages,
}
