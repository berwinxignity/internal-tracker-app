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

/** Removes a User for good. Their open cards go to replacementId, or to nobody. */
export async function removeMember(id: string, replacementId: string | null) {
  await api('POST', `/workspace/members/${id}/remove`, { replacementId })
  await reloadPeople()
}

/** The people of the signed-in person's workspace, from the backend. */
export async function reloadPeople() {
  const members = await api<Member[]>('GET', '/workspace/people')
  memberStore.set(members.map((member) => ({ ...member, joined: toDay(member.joined) })))
}
