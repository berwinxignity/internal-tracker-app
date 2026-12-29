import { useEffect, useSyncExternalStore } from 'react'
import { useParams } from 'react-router'
import { completeInvite, getInviteTenantRef, inviteStore, loadInvite, startSetup } from '../data/onboarding'
import type { Member } from '../data/people'
import { getPasswordChecks } from '../data/passwordRules'
import * as data from '../data/workspaceAuth'
import { useAdminSession } from './useAdminSession'
import { useTenant } from './useTenant'

export type { OnboardingDetails } from '../data/workspaceAuth'

/** The signed-in client person. A session counts only in the workspace it was made in. */
export function useWorkspaceSession() {
  const { tenantId } = useTenant()
  const session = useSyncExternalStore(data.workspaceSession.subscribe, data.workspaceSession.get)

  return {
    session: session?.tenantId === tenantId ? session : null,
    signOut: data.signOut,
  }
}

/** The signed-in client person, whichever workspace is in the address. */
export const useSignedInPerson = () => useSyncExternalStore(data.workspaceSession.subscribe, data.workspaceSession.get)

/** Onboarding from the emailed link (/invite/:token): a new Platform Admin, a workspace's first admin, or someone an admin invited. */
export function useOnboarding() {
  const { token } = useParams()
  const { adoptNewAdmin } = useAdminSession()
  const state = useSyncExternalStore(inviteStore.subscribe, inviteStore.get)
  useEffect(() => {
    if (token) void loadInvite(token)
  }, [token])
  const isCurrent = token !== undefined && state?.token === token
  const info = isCurrent ? state.info : undefined
  const setup = isCurrent ? state.setup : undefined

  return {
    status: !token ? ('invalid' as const) : isCurrent ? state.status : ('loading' as const),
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
    /** Set only for people an admin of the workspace invited. */
    invited: info?.invitedBy
      ? { role: (info.role === 'ADMIN' ? 'Workspace Admin' : 'User') as Member['role'], invitedBy: info.invitedBy }
      : undefined,
    getPasswordChecks,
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
