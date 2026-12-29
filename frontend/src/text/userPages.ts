export const userLayout = {
  role: 'User',
  myBoards: 'My Boards',
  yourBoards: 'Your boards',
  settings: 'Profile & Settings',
  searchPlaceholder: 'Search your boards and cards',
}

export const myBoards = {
  title: 'My Boards',
  intro: (workspace: string) =>
    `Boards you’ve been added to in ${workspace}. Need another board? Ask your workspace admin.`,
  filter: 'Filter boards',
  assigned: (count: number) => `${count} ${count === 1 ? 'card' : 'cards'} assigned to you`,
  done: (count: number, total: number) => `${count} of ${total} ${total === 1 ? 'card' : 'cards'} done`,
  open: (count: number) => `${count} open`,
  members: (count: number) => `${count} ${count === 1 ? 'member' : 'members'}`,
  noMatch: (query: string) => `No boards match “${query}”.`,
  empty: {
    title: 'You haven’t been added to any boards yet',
    intro: 'Ask your workspace admin to give you access. Boards will appear here as soon as they do.',
  },
}

export const userNotFound = {
  title: 'Page not found',
  intro: 'This page doesn’t exist or isn’t available to you.',
  link: 'Go to My Boards',
}

export const invitationEmail = {
  subject: (workspace: string) => `You’re invited to join ${workspace}`,
  to: (email: string, time: string) => `to ${email} · ${time}`,
  title: (first: string, admin: string, workspace: string) =>
    `Hi${first && ` ${first}`}, ${admin} invited you to ${workspace}`,
  added: 'You’ve been added as a',
  boards: 'You’ll be able to work on cards in these boards:',
  accept: 'Accept invitation',
  note: 'This link works once and expires in 72 hours. You’ll set a password and set up Microsoft Authenticator. If you weren’t expecting this, you can ignore this email.',
}

export const boardMembers = {
  open: (count: number) => `Members (${count})`,
  title: 'Board members',
  intro: 'Everyone who can see this board.',
  you: '(you)',
  away: (date: string) => `Away until ${date}`,
  close: 'Close members',
  note: 'Read-only. Ask your workspace admin to add or remove people.',
}
