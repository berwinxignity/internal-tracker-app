/** Stand-in for the backend that holds the members of each workspace. Kept in memory. */
import { toDay } from '../dates'
import { api } from '../api'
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

export const memberStore = createStore<readonly Member[]>([])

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

/** The people of the signed-in person's workspace, from the backend. */
export async function reloadPeople() {
  const members = await api<Member[]>('GET', '/workspace/people')
  memberStore.set(members.map((member) => ({ ...member, joined: toDay(member.joined) })))
}
