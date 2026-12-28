import { useEffect, useState, useSyncExternalStore } from 'react'
import { useParams } from 'react-router'
import { boardStore, updateBoard } from '../data/boards'
import { acceptInvitation, getHoursLeft, invitationStore } from '../data/invitations'
import { completeInvite, getInviteTenantRef, inviteStore, loadInvite, startSetup } from '../data/onboarding'
import { addMember, type Member } from '../data/people'
import * as data from '../data/workspaceAuth'
import { todayIso } from '../dates'
import { useAdminSession } from './useAdminSession'
import { useTenant } from './useTenant'

export type { OnboardingDetails } from '../data/workspaceAuth'

/** The signed-in client person. A session counts only in the workspace it was made in. */
export function useWorkspaceSession() {
  const { tenantId } = useTenant()
  const session = useSyncExternalStore(data.workspaceSession.subscribe, data.workspaceSession.get)

  return {
    session: session?.tenantId === tenantId ? session : null,
    verifyCode: data.verifyCode,
    signOut: data.signOut,
  }
}

/** The signed-in client person, whichever workspace is in the address. */
export const useSignedInPerson = () => useSyncExternalStore(data.workspaceSession.subscribe, data.workspaceSession.get)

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

/**
 * Onboarding of a workspace's first admin, or of someone invited by an admin.
 * From the emailed link (/invite/:token) it talks to the backend; the old sample flow is kept for the
 * "invited by an admin" links until those are connected too.
 */
export function useOnboarding() {
  const { token } = useParams()
  const fromLink = useInviteOnboarding(token)
  const sample = useSampleOnboarding()
  return token ? fromLink : sample
}

function useInviteOnboarding(token: string | undefined) {
  const { adoptNewAdmin } = useAdminSession()
  const state = useSyncExternalStore(inviteStore.subscribe, inviteStore.get)
  useEffect(() => {
    if (token) void loadInvite(token)
  }, [token])
  const isCurrent = token !== undefined && state?.token === token
  const info = isCurrent ? state.info : undefined
  const setup = isCurrent ? state.setup : undefined

  return {
    status: !token ? ('ready' as const) : isCurrent ? state.status : ('loading' as const),
    invitation: {
      workspaceName: info?.workspaceName ?? '',
      name: info?.name ?? '',
      email: info?.email ?? '',
      hoursLeft: info?.hoursLeft ?? 72,
      setupKey: setup?.setupKey ?? '',
      qrPath: setup?.qrPath ?? '',
      qrSize: setup?.qrSize ?? 29,
    },
    isPlatform: info?.role === 'PLATFORM',
    /** Set only for people an admin invited. This link is for a workspace's first admin. */
    invited: undefined as { role: Member['role']; invitedBy: string } | undefined,
    getPasswordChecks: data.getPasswordChecks,
    /** Sends the password and gets the authenticator QR code back. */
    prepare: (details: data.OnboardingDetails) =>
      token && info ? startSetup(token, { name: details.name, password: details.password, workspaceName: details.workspaceName }) : Promise.resolve(false),
    getTenantRef: getInviteTenantRef,
    async completeOnboarding(_details: data.OnboardingDetails, code: string) {
      if (!token) return 'invalid' as const
      const outcome = await completeInvite(token, code)
      if (outcome.result !== 'success') return outcome.result === 'locked' ? ('locked' as const) : ('invalid' as const)
      const { user } = outcome
      if (user.role === 'platform_admin') {
        adoptNewAdmin(user, user.recoveryCodes ?? [])
        return 'success' as const
      }
      data.adoptSignedInUser({
        tenantRef: user.tenantRef,
        name: user.name,
        email: user.email,
        tenantName: user.tenantName,
        isAdmin: user.role === 'tenant_admin',
      })
      return 'success' as const
    },
  }
}

function useSampleOnboarding() {
  const { tenantId, workspace } = useTenant()
  const { invitation: invited, invitedBy } = useInvitation()
  const first = data.getInvitation(workspace)

  return {
    status: 'ready' as const,
    isPlatform: false,
    prepare: (details: data.OnboardingDetails) => {
      void details
      return Promise.resolve(true)
    },
    getTenantRef: (): number | undefined => undefined,
    invitation: invited
      ? { ...first, name: invited.name, email: invited.email, hoursLeft: Math.ceil(getHoursLeft(invited)), qrSize: 29 }
      : { ...first, qrSize: 29 },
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
