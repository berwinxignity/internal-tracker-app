/** Stand-in for the backend that holds the members of each workspace. Kept in memory. */
import { createStore } from './createStore'

export interface Member {
  id: string
  tenantId: string
  name: string
  email: string
  role: 'Workspace Admin' | 'User'
  status: 'Active' | 'Inactive'
  /** Number of a --color-client colour in colors.css. */
  color: number
  /** Year-month-day. */
  joined: string
  /** Picture as a data address. */
  photo?: string | null
}

const samples: Omit<Member, 'tenantId'>[] = [
  { id: 'lena', name: 'Lena Okafor', email: 'pm@halcyonfreight.com', role: 'Workspace Admin', status: 'Active', color: 8, joined: '2026-11-28' },
  { id: 'tom', name: 'Tom Briggs', email: 'tom@halcyonfreight.com', role: 'User', status: 'Active', color: 3, joined: '2026-11-29' },
  { id: 'mei', name: 'Mei Kwan', email: 'mei@halcyonfreight.com', role: 'User', status: 'Active', color: 7, joined: '2026-11-29' },
  { id: 'ravi', name: 'Ravi Shah', email: 'ravi@halcyonfreight.com', role: 'User', status: 'Active', color: 6, joined: '2026-11-30' },
  { id: 'ana', name: 'Ana Duarte', email: 'ana@halcyonfreight.com', role: 'Workspace Admin', status: 'Active', color: 5, joined: '2026-11-30' },
  { id: 'jae', name: 'Jae Park', email: 'jae@halcyonfreight.com', role: 'User', status: 'Active', color: 2, joined: '2026-12-01' },
  { id: 'sofia', name: 'Sofia Nunes', email: 'sofia@halcyonfreight.com', role: 'User', status: 'Active', color: 1, joined: '2026-12-01' },
  { id: 'priya', name: 'Priya Nair', email: 'priya.nair@halcyonfreight.com', role: 'User', status: 'Active', color: 6, joined: '2026-12-02' },
  { id: 'carl', name: 'Carl Webb', email: 'carl@halcyonfreight.com', role: 'User', status: 'Inactive', color: 4, joined: '2026-11-29' },
]

/** Only the sample workspace has members besides its first admin. */
export const memberStore = createStore<readonly Member[]>(samples.map((sample) => ({ ...sample, tenantId: '1001' })))

const COLORS = 8

/** Returns the new member's ID. */
export function addMember(values: Pick<Member, 'tenantId' | 'name' | 'email' | 'role' | 'joined'>) {
  const all = memberStore.get()
  const id = `member-${all.length + 1}`
  memberStore.set([...all, { ...values, id, status: 'Active', color: (all.length % COLORS) + 1 }])
  return id
}

export function removeMember(tenantId: string, id: string) {
  memberStore.set(memberStore.get().filter((member) => member.tenantId !== tenantId || member.id !== id))
}
