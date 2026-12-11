import { useState, useSyncExternalStore } from 'react'
import { useParams } from 'react-router'
import { boardStore, updateBoard } from '../data/boards'
import { acceptInvitation, getHoursLeft, invitationStore } from '../data/invitations'
import { addMember, type Member } from '../data/people'
import * as data from '../data/workspaceAuth'
import { todayIso } from '../dates'
import { useTenant } from './useTenant'

export type { OnboardingDetails } from '../data/workspaceAuth'

/** Sign-in of client users. A session counts only in the workspace it was made in. */
export function useWorkspaceSession() {
  const { tenantId } = useTenant()
  const session = useSyncExternalStore(data.workspaceSession.subscribe, data.workspaceSession.get)

  return {
    session: session?.tenantId === tenantId ? session : null,
    signIn: (email: string, password: string, role: Member['role']) => data.signIn(tenantId, email, password, role),
    verifyCode: data.verifyCode,
    signOut: data.signOut,
  }
}

export function useWorkspacePasswordReset() {
  const { tenantId } = useTenant()

  return {
    requestEmail: data.requestEmail,
    resetPassword: (email: string, newPassword: string, code: string) =>
      data.resetPassword(tenantId, email, newPassword, code),
    getChecks: (email: string, password: string) =>
      data.getPasswordChecks(password, [email]),
  }
}

/** The invitation whose number is in the address. Real links will hold a secret instead. */
export function useInvitation() {
  const { tenantId, workspace } = useTenant()
  const { invitationId } = useParams()
  const all = useSyncExternalStore(invitationStore.subscribe, invitationStore.get)
  const invitation = all.find((item) => item.tenantId === tenantId && String(item.id) === invitationId)
  const boards = boardStore
    .get()
    .filter(({ tenantId: owner, id }) => owner === tenantId && invitation?.boardIds.includes(id))
  // An invitation that is used while this page is open must not turn into an error.
  const [wasUsable] = useState(() => invitation?.status === 'Pending' && getHoursLeft(invitation) > 0)

  return {
    invitation: wasUsable ? invitation : undefined,
    boards,
    /** The sample does not remember who sent it. */
    invitedBy: data.getInvitation(workspace).name,
    workspaceName: workspace?.workspaceName ?? '',
  }
}

/** Onboarding of a workspace's first admin, or of someone invited by an admin. */
export function useOnboarding() {
  const { tenantId, workspace } = useTenant()
  const { invitation: invited, invitedBy } = useInvitation()
  const first = data.getInvitation(workspace)

  return {
    invitation: invited
      ? { ...first, name: invited.name, email: invited.email, hoursLeft: Math.ceil(getHoursLeft(invited)) }
      : first,
    /** Set when an admin of the workspace sent the invitation. */
    invited: invited && { role: invited.role, invitedBy },
    getPasswordChecks: data.getPasswordChecks,
    async completeOnboarding(details: data.OnboardingDetails, code: string) {
      const role = invited?.role ?? 'Workspace Admin'
      const email = invited?.email ?? workspace?.email ?? ''
      const result = await data.completeOnboarding(tenantId, email, role, details, code)
      if (result === 'success' && invited) {
        const memberId = addMember({ tenantId, name: details.name, email, role, joined: todayIso() })
        for (const board of boardStore.get()) {
          if (board.tenantId !== tenantId || !invited.boardIds.includes(board.id)) continue
          updateBoard(tenantId, board.id, { memberIds: [...board.memberIds, memberId] })
        }
        acceptInvitation(invited.id, details.name)
      }
      return result
    },
  }
}
