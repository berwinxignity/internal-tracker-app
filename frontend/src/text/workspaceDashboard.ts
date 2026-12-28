export const workspaceDashboard = {
  pageTitle: 'Dashboard',
  welcome: (name: string) => `Welcome back, ${name}`,
  intro: (date: string, overdue: number) =>
    `${date} · ${overdue} ${overdue === 1 ? 'card is' : 'cards are'} overdue across your boards.`,
  createBoard: 'Create Board',
  kpi: { boards: 'Boards', myOpenCards: 'My open cards', overdue: 'Overdue cards', highPriority: 'High priority' },
  people: {
    title: 'People',
    tag: 'Workspace Admin view',
    total: 'People',
    active: 'Active',
    inactive: 'Inactive',
    pending: 'Pending invites',
    unassigned: 'Unassigned',
    unassignedNote: 'No board access',
    signedOut: 'Inactive 7+ days',
    signedOutNote: 'Auto signed out',
  },
  mine: {
    title: 'My open cards',
    count: (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`,
    none: 'No open cards are assigned to you.',
  },
  overdue: {
    title: 'Overdue',
    count: (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`,
    days: (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`,
    none: 'No overdue cards.',
  },
  highPriority: {
    title: 'High priority',
    count: (count: number) => `${count} open`,
    tag: 'High',
    none: 'No high priority cards.',
  },
  boards: {
    title: 'Your boards',
    viewAll: 'View all',
    done: (done: number, total: number) => `${done} of ${total} done`,
    none: 'No boards yet.',
  },
  inactive: {
    title: 'Inactive 7+ days',
    intro:
      'Members automatically signed out after 7 days without signing in or using the workspace. Their accounts stay active.',
    openPeople: 'Open People',
    lastActive: (date: string) => `Last active ${date}`,
    signedOut: (date: string) => `Signed out ${date}`,
    none: 'No inactive members.',
  },
}
