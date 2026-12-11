/** Sample dashboard data from the design. */
export interface AttentionItem {
  client: string
  workspaceId: string
  status: 'Failed' | 'Expired' | 'Pending'
  detail: string
}

export interface InactiveUser {
  name: string
  id: string
  type: 'admin' | 'client'
  workspace: string
  lastActive: string
  signedOut: string
}

const attention: AttentionItem[] = [
  { client: 'Kestrel Analytics', workspaceId: 'kestrel-analytics', status: 'Failed', detail: 'Invitation email bounced · ops@kestrel-analytics.co' },
  { client: 'Bluefin Retail', workspaceId: 'bluefin-retail', status: 'Expired', detail: 'Link expired 2 days ago · it@bluefinretail.com' },
  { client: 'Orchard & Pine', workspaceId: 'orchard-pine', status: 'Pending', detail: 'Invited 20 hours ago · expires in 52 h' },
]

const activity = [
  { initials: 'JS', isSystem: false, actor: 'Jordan Sato', action: 'created workspace', target: 'Meridian Studio', event: 'workspace.created · 09:14' },
  { initials: 'SY', isSystem: true, actor: 'System:', action: 'client activated', target: 'Halcyon Freight', event: 'organization.activated · 08:52' },
  { initials: 'AM', isSystem: false, actor: 'Alex Morgan', action: 'updated settings', target: 'Default timezone', event: 'platform.settings_updated · Yesterday' },
]

const inactiveUsers: InactiveUser[] = [
  { name: 'Chris Wong', id: 'chris.wong@tracker-admin.io', type: 'admin', workspace: 'Platform-wide', lastActive: '22 Nov 2026', signedOut: '29 Nov 2026' },
  { name: 'Marcus Ellery', id: 'm.ellery', type: 'client', workspace: 'Kestrel Analytics', lastActive: '20 Nov 2026', signedOut: '27 Nov 2026' },
  { name: 'Carl Webb', id: 'cwebb', type: 'client', workspace: 'Halcyon Freight', lastActive: '23 Nov 2026', signedOut: '30 Nov 2026' },
  { name: 'Dana Ruiz', id: 'druiz', type: 'client', workspace: 'Brightpath Ops', lastActive: '24 Nov 2026', signedOut: '1 Dec 2026' },
  { name: 'Owen Price', id: 'oprice', type: 'client', workspace: 'Brightpath Ops', lastActive: '24 Nov 2026', signedOut: '1 Dec 2026' },
  { name: 'Ines Moreau', id: 'imoreau', type: 'client', workspace: 'Torrent Labs', lastActive: '25 Nov 2026', signedOut: '2 Dec 2026' },
  { name: 'Ben Hollis', id: 'bhollis', type: 'client', workspace: 'Ridgeway Legal', lastActive: '25 Nov 2026', signedOut: '2 Dec 2026' },
]

export const sampleDashboard = {
  clients: { active: 39, pending: 6, inactive: 3, recentlyActivated: 5 },
  invitations: { failed: 1, expired: 1 },
  growth: {
    year: 2026,
    months: [
      { name: 'January', count: 2 },
      { name: 'February', count: 3 },
      { name: 'March', count: 2 },
      { name: 'April', count: 4 },
      { name: 'May', count: 3 },
      { name: 'June', count: 5 },
      { name: 'July', count: 4 },
      { name: 'August', count: 6 },
      { name: 'September', count: 4 },
      { name: 'October', count: 5 },
      { name: 'November', count: 6 },
      { name: 'December', count: 4 },
    ],
  },
  attention,
  activity,
  inactiveUsers,
}
