export interface ShortcutGroup {
  title: string
  items: readonly { what: string; keys: readonly string[] }[]
}

const go = (what: string, key: string) => ({ what: `Go to ${what}`, keys: [key] })
const help = { what: 'Show keyboard shortcuts', keys: ['?'] }
const search = { what: 'Search', keys: ['/'] }
const close = { what: 'Close a menu, dialog or panel', keys: ['Esc'] }

const workspace: readonly ShortcutGroup[] = [
  {
    title: 'Anywhere',
    items: [
      help,
      search,
      go('Dashboard', 'D'),
      go('Your Boards', 'B'),
      go('Notifications', 'N'),
      go('People', 'P'),
      go('Profile & Settings', 'S'),
      close,
    ],
  },
  {
    title: 'Dashboard',
    items: [{ what: 'Add a card', keys: ['C'] }],
  },
  {
    title: 'Board',
    items: [
      { what: 'Full-screen board on / off', keys: ['Shift', 'Z'] },
      { what: 'Exit full-screen', keys: ['Esc'] },
      { what: 'New card in the first stage', keys: ['C'] },
      { what: 'Show only my cards', keys: ['M'] },
      { what: 'Choose a card (then arrows)', keys: ['J', 'K'] },
      { what: 'Open the chosen card', keys: ['Enter'] },
      { what: 'Move the chosen card', keys: ['Shift', '← →'] },
    ],
  },
  {
    title: 'Open card',
    items: [
      { what: 'Post comment', keys: ['Ctrl', 'Enter'] },
      { what: 'Close the card', keys: ['Esc'] },
    ],
  },
]

/** Users have no dashboard, notifications or people pages. */
const user: readonly ShortcutGroup[] = [
  { title: 'Anywhere', items: [help, search, go('My Boards', 'B'), go('Profile & Settings', 'S'), close] },
  ...workspace.slice(2),
]

const admin: readonly ShortcutGroup[] = [
  {
    title: 'Anywhere',
    items: [
      help,
      search,
      go('Dashboard', 'D'),
      go('Workspaces', 'W'),
      go('Audit Log', 'A'),
      go('Profile & Settings', 'S'),
      close,
    ],
  },
]

export const shortcuts = {
  showGuide: 'Show how to use again',
  title: 'Keyboard shortcuts',
  intro: 'Shortcuts don’t fire while you are typing in a field, except Esc.',
  close: 'Close',
  workspace,
  user,
  admin,
}
