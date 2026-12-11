import { useSyncExternalStore } from 'react'
import { memberStore, type Member } from '../data/people'
import { getProfile, profileStore, toProfileKey } from '../data/workspaceProfile'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

export type { Member } from '../data/people'

/** Members of the workspace in the address. */
export function usePeople() {
  const { tenantId, workspace } = useTenant()
  const { session } = useWorkspaceSession()
  const all = useSyncExternalStore(memberStore.subscribe, memberStore.get)
  useSyncExternalStore(profileStore.subscribe, profileStore.get)
  const myPhoto = getProfile(toProfileKey(tenantId, session?.email ?? '')).photo
  const listed = all
    .filter((member) => member.tenantId === tenantId)
    // The signed-in person may have changed their name or picture.
    .map((member) => (member.email === session?.email ? { ...member, name: session.name, photo: myPhoto } : member))
  // A new workspace has no list yet, but always its first admin.
  const firstAdmin: Member | null = session && {
    id: 'first-admin',
    tenantId,
    name: session.name,
    email: session.email,
    role: 'Workspace Admin',
    status: 'Active',
    color: 8,
    joined: workspace?.created ?? '',
    photo: myPhoto,
  }
  const members = listed.length === 0 && firstAdmin ? [firstAdmin] : listed
  const me = members.find((member) => member.email === session?.email)
  const active = members.filter((member) => member.status === 'Active')

  return {
    members,
    me,
    /** The signed-in person. */
    currentPerson: { name: session?.name ?? '', color: me?.color ?? 8, photo: myPhoto },
    /** Everyone with access to a board. */
    getBoardPeople: (memberIds: readonly string[]) =>
      active.filter((member) => member.role === 'Workspace Admin' || memberIds.includes(member.id)),
    /** People whose board access can be chosen. Workspace Admins always have access. */
    activeUsers: active.filter((member) => member.role === 'User'),
    admins: active.filter((member) => member.role === 'Workspace Admin'),
    adminCount: active.filter((member) => member.role === 'Workspace Admin').length,
    /** Someone who was removed from the workspace. */
    isFormer: (name: string) => !members.some((member) => member.name === name),
  }
}
