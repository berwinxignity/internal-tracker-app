export const adminDashboard = {
  pageTitle: 'Platform Admin – Dashboard',
  greeting(hour: number, firstName: string) {
    const partOfDay = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
    return `Good ${partOfDay}, ${firstName}`
  },
  intro: 'Here’s how client workspaces are doing across the platform.',
  loading: 'Loading…',
  loadFailed: 'The dashboard could not be loaded. Refresh the page to try again.',
  kpi: {
    total: 'Total Clients',
    totalNote: 'One workspace each',
    active: 'Active Clients',
    activeNote: 'Onboarding complete',
    pending: 'Pending Clients',
    pendingNote: 'Invitation sent',
    inactive: 'Inactive Clients',
    inactiveNote: 'Deactivated',
    invitations: 'Invitations Needing Attention',
    invitationsNote: (failed: number, expired: number) => `${failed} failed · ${expired} expired — review`,
    inactiveUsers: 'Inactive 7+ Days',
    inactiveUsersNote: (admins: number, clients: number) =>
      `Auto signed out · ${admins} admin · ${clients} client users`,
  },
  growth: {
    title: 'Workspaces created per month',
    total: (year: number, count: number) => `${year} · ${count} total`,
    tooltip: (month: string, count: number) => `${month}: ${count} workspaces`,
  },
  status: {
    title: 'Client status',
    total: (count: number) => `${count} clients`,
    active: 'Active',
    pending: 'Pending',
    inactive: 'Inactive',
    chartLabel: (active: number, pending: number, inactive: number) =>
      `${active} active, ${pending} pending, ${inactive} inactive`,
    recent: (count: number) => `+${count} clients activated in the last 30 days`,
  },
  attention: { title: 'Needs attention', viewAll: 'View all', resend: 'Resend', view: 'View' },
  activity: { title: 'Recent platform activity', openLog: 'Open Audit Log' },
  inactive: {
    title: 'Inactive 7+ days',
    intro:
      'Users automatically signed out after 7 days without signing in or using the platform. Their accounts stay active.',
    all: 'All',
    admins: 'Platform Admins',
    clients: 'Client users',
    admin: 'Platform Admin',
    client: 'Client user',
    columns: ['User', 'Type', 'Workspace', 'Last active', 'Signed out'],
  },
}
