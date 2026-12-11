import { useSyncExternalStore } from 'react'
import * as data from '../data/adminUsers'

export type { AdminUser } from '../data/adminUsers'

const actions = {
  invite: data.inviteAdmin,
  revokeInvitation: data.revokeAdminInvitation,
  deactivate: data.deactivateAdmin,
  reactivate: data.reactivateAdmin,
  resetMfa: data.resetAdminMfa,
}

export function useAdminUsers() {
  const users = useSyncExternalStore(data.subscribeToAdminUsers, data.getAdminUsers)
  return { users, ...actions }
}
