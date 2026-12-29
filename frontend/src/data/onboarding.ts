import { api, ApiError } from '../api'
import { createStore } from './createStore'

/**
 * Accepting an invitation from the emailed link (/invite/:token), through the backend:
 * check the link, send the password to get the authenticator QR code, then finish with the 6-digit code.
 */
export interface InviteInfo {
  workspaceName: string
  name: string
  email: string
  /** Who invited them. Not set for a Platform Admin or a workspace's first admin. */
  invitedBy?: string
  /** PLATFORM: a new Platform Admin, who has no workspace. */
  role: 'ADMIN' | 'MEMBER' | 'PLATFORM'
  hoursLeft: number
}

export interface InviteSetup {
  /** Locked by the backend. It holds the chosen password and key until the right code arrives. */
  ticket: string
  setupKey: string
  /** The QR code as one SVG path on a qrSize x qrSize grid. */
  qrPath: string
  qrSize: number
}

export interface InviteUser {
  role: 'platform_admin' | 'tenant_admin' | 'tenant_user'
  name: string
  email: string
  tenantRef: number
  tenantName: string
  /** Only for a new Platform Admin, shown once. */
  recoveryCodes?: string[]
}

interface State {
  token: string
  status: 'loading' | 'ready' | 'invalid'
  info?: InviteInfo
  setup?: InviteSetup
  /** Set once the account is created. */
  tenantRef?: number
}

export const inviteStore = createStore<State | null>(null)

const update = (changes: Partial<State>) => {
  const state = inviteStore.get()
  if (state) inviteStore.set({ ...state, ...changes })
}

export async function loadInvite(token: string): Promise<void> {
  if (inviteStore.get()?.token === token) return
  inviteStore.set({ token, status: 'loading' })
  try {
    const info = await api<InviteInfo>('GET', `/invitations/${encodeURIComponent(token)}`)
    if (inviteStore.get()?.token === token) update({ status: 'ready', info })
  } catch {
    if (inviteStore.get()?.token === token) update({ status: 'invalid' })
  }
}

/** Sends the chosen name and password, and gets the QR code and key to put in the authenticator app. */
export async function startSetup(token: string, details: { name: string; password: string; workspaceName: string }): Promise<boolean> {
  try {
    const setup = await api<InviteSetup>('POST', `/invitations/${encodeURIComponent(token)}/start`, details)
    update({ setup })
    return true
  } catch {
    update({ setup: undefined })
    return false
  }
}

export type CompleteResult = { result: 'success'; user: InviteUser } | { result: 'invalid' | 'locked' | 'error' }

export async function completeInvite(token: string, code: string): Promise<CompleteResult> {
  const ticket = inviteStore.get()?.setup?.ticket
  if (!ticket) return { result: 'error' }
  try {
    const user = await api<InviteUser>('POST', `/invitations/${encodeURIComponent(token)}/complete`, { ticket, code })
    update({ tenantRef: user.tenantRef })
    return { result: 'success', user }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return { result: 'invalid' }
    if (error instanceof ApiError && error.status === 429) return { result: 'locked' }
    return { result: 'error' }
  }
}

export const getInviteTenantRef = () => inviteStore.get()?.tenantRef
