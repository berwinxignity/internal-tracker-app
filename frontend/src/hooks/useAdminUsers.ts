import { useEffect, useSyncExternalStore } from 'react'
import { adminUserAction, adminUsersStore, loadAdminUsers } from '../data/adminUsers'

export type { ActionResult, AdminUser } from '../data/adminUsers'

const actions = {
  invite: (name: string, email: string) => adminUserAction('invite', { name, email }),
  resend: (email: string) => adminUserAction('resend', { email }),
  revokeInvitation: (email: string) => adminUserAction('revoke', { email }),
  deactivate: (email: string) => adminUserAction('deactivate', { email }),
  reactivate: (email: string) => adminUserAction('reactivate', { email }),
  resetMfa: (email: string) => adminUserAction('reset-mfa', { email }),
}

export function useAdminUsers() {
  const users = useSyncExternalStore(adminUsersStore.subscribe, adminUsersStore.get)
  useEffect(() => void loadAdminUsers().catch(() => undefined), [])
  return { users, ...actions }
}
