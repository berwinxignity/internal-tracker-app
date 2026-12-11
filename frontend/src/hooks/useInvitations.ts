import { useSyncExternalStore } from 'react'
import * as data from '../data/invitations'
import { useRecordEvent } from './useAuditLog'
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
  const { members, currentPerson } = usePeople()
  const all = useSyncExternalStore(data.invitationStore.subscribe, data.invitationStore.get)
  const invitations = all
    .filter((item) => item.tenantId === tenantId)
    .map((item): Invitation => {
      const hoursLeft = Math.ceil(data.getHoursLeft(item))
      return { ...item, hoursLeft, status: item.status === 'Pending' && hoursLeft <= 0 ? 'Expired' : item.status }
    })
  const record = useRecordEvent()
  const recordInvitation = (name: string, id: string, target = '') =>
    record({ name, id, category: 'Invitations', target, change: '—' })
  const getEmail = (id: number) => invitations.find((item) => item.id === id)?.email
  const pending = invitations.filter((item) => item.status === 'Pending')

  return {
    invitations,
    pendingCount: pending.length,
    canInvite: (email: string) =>
      ![...members, ...pending].some((item) => item.email.toLowerCase() === email.toLowerCase()),
    invite(values: data.NewInvitation) {
      data.addInvitation(tenantId, values)
      recordInvitation('Invitation sent', 'invitation.sent', values.email)
    },
    resend(id: number) {
      const isSent = data.resendInvitation(id)
      if (isSent) recordInvitation('Invitation resent', 'invitation.resent', getEmail(id))
      return isSent
    },
    revoke(id: number) {
      data.revokeInvitation(id, currentPerson.name)
      recordInvitation('Invitation revoked', 'invitation.revoked', getEmail(id))
    },
  }
}
