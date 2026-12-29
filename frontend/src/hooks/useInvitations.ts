import { useSyncExternalStore } from 'react'
import * as data from '../data/invitations'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

export interface Invitation extends Omit<data.Invitation, 'status'> {
  status: data.Invitation['status'] | 'Expired'
  /** Hours until the link stops working. */
  hoursLeft: number
}

/** Invitations of the workspace in the address. */
export function useInvitations() {
  const { tenantId } = useTenant()
  const { members } = usePeople()
  const all = useSyncExternalStore(data.invitationStore.subscribe, data.invitationStore.get)
  const invitations = all
    .filter((item) => item.tenantId === tenantId)
    .map((item): Invitation => {
      const hoursLeft = Math.ceil(data.getHoursLeft(item))
      return { ...item, hoursLeft, status: item.status === 'Pending' && hoursLeft <= 0 ? 'Expired' : item.status }
    })
  const pending = invitations.filter((item) => item.status === 'Pending')

  return {
    invitations,
    pendingCount: pending.length,
    canInvite: (email: string) =>
      ![...members, ...pending].some((item) => item.email.toLowerCase() === email.toLowerCase()),
    /** These three fail when the backend refuses. */
    invite: data.addInvitation,
    resend: data.resendInvitation,
    revoke: data.revokeInvitation,
  }
}
