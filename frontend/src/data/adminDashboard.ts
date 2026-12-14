import { api } from '../api'

/** Platform Admin dashboard numbers, from the backend (GET /api/admin/dashboard). */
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

export interface ActivityItem {
  initials: string
  isSystem: boolean
  actor: string
  action: string
  target: string
  event: string
}

export interface Dashboard {
  clients: { active: number; pending: number; inactive: number; recentlyActivated: number }
  invitations: { failed: number; expired: number }
  growth: { year: number; months: { name: string; count: number }[] }
  attention: AttentionItem[]
  activity: ActivityItem[]
  inactiveUsers: InactiveUser[]
}

/** What the screens show before the numbers arrive. */
export const emptyDashboard: Dashboard = {
  clients: { active: 0, pending: 0, inactive: 0, recentlyActivated: 0 },
  invitations: { failed: 0, expired: 0 },
  growth: { year: new Date().getFullYear(), months: [] },
  attention: [],
  activity: [],
  inactiveUsers: [],
}

interface DashboardResponse extends Omit<Dashboard, 'activity'> {
  activity: { initials: string; isSystem: boolean; actor: string; action: string; target: string; kind: string; at: string }[]
}

/** "09:14" for today, "Yesterday", or "3 Dec" for older events. */
function when(iso: string): string {
  const date = new Date(iso)
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86_400_000)
  if (days <= 0) return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (days === 1) return 'Yesterday'
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export async function fetchDashboard(): Promise<Dashboard> {
  const response = await api<DashboardResponse>('GET', '/admin/dashboard')
  return {
    ...response,
    activity: response.activity.map(({ kind, at, ...item }) => ({ ...item, event: `${kind} · ${when(at)}` })),
  }
}
