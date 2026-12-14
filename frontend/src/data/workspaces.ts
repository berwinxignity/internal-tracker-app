import { api, ApiError } from '../api'
import { showNotice } from '../notice'
import { common } from '../text/common'

/**
 * The workspace list and the actions on it, saved through the backend. After an action the list is read again,
 * so the screen shows what was really saved.
 */
export type WorkspaceStatus = 'Pending' | 'Active' | 'Inactive'

export interface HistoryEntry {
  /** Chooses the icon and colour. */
  kind: 'created' | 'sent' | 'stopped' | 'done'
  title: string
  detail: string
}

export interface Workspace {
  id: string
  /** Number in the workspace's address, such as 1001 in /t/1001. Never changes or gets reused. */
  tenantId: string
  clientName: string
  workspaceName: string
  email: string
  contactName: string
  /** Contact number. Empty when not given. */
  phone: string
  domain: string
  /** null until the client has finished onboarding. */
  members: number | null
  /** Year-month-day. */
  created: string
  createdBy: string
  /** Workspace ID shown on screen. */
  reference: string
  /** Newest first. */
  history: readonly HistoryEntry[]
  status: WorkspaceStatus
  invitation?: 'Sent' | 'Failed' | 'Expired' | 'Revoked'
  /** Small text under the status. */
  statusNote?: string
}

export interface NewWorkspace {
  clientName: string
  workspaceName: string
  domain: string
  contactName: string
  /** Contact number. Empty when not given. */
  phone: string
  email: string
}

export type WorkspaceEdit = Pick<Workspace, 'clientName' | 'workspaceName' | 'domain' | 'email' | 'phone'>

export type DuplicateField = 'clientName' | 'domain' | 'email'

/** Another client already uses the name, domain or email. */
export class DuplicateError extends Error {
  readonly fields: readonly DuplicateField[]

  constructor(fields: readonly DuplicateField[]) {
    super('Duplicate workspace')
    this.fields = fields
  }
}

let workspaces: readonly Workspace[] = []

const listeners = new Set<() => void>()

export function subscribeToWorkspaces(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const getWorkspaces = () => workspaces

function save(next: readonly Workspace[]) {
  workspaces = next
  listeners.forEach((listener) => listener())
}

/** Fields already used by another client. Capital letters do not matter. */
export function findDuplicates(values: Pick<NewWorkspace, DuplicateField>, exceptId?: string): DuplicateField[] {
  const isSame = (a: string, b: string) => a !== '' && a.trim().toLowerCase() === b.trim().toLowerCase()
  const fields: DuplicateField[] = ['clientName', 'domain', 'email']
  return fields.filter((field) => workspaces.some((workspace) => workspace.id !== exceptId && isSame(workspace[field], values[field])))
}

/** Fills the list from the backend. */
export async function loadWorkspaces(): Promise<void> {
  save(await api<Workspace[]>('GET', '/admin/workspaces'))
}

/** For a client person: their own workspace, so its pages can find it. They cannot read the whole list. */
export function ensureWorkspace(tenantId: string, name: string) {
  if (workspaces.some((workspace) => workspace.tenantId === tenantId)) return
  save([
    ...workspaces,
    {
      id: tenantId,
      tenantId,
      clientName: name,
      workspaceName: name,
      email: '',
      contactName: '',
      phone: '',
      domain: '',
      members: null,
      created: new Date().toISOString().slice(0, 10),
      createdBy: '',
      reference: '',
      history: [],
      status: 'Active',
    },
  ])
}

/** Saves the client on the backend, which creates its database and emails the first admin's invitation. */
export async function createWorkspace(values: NewWorkspace): Promise<Workspace> {
  try {
    const workspace = await api<Workspace>('POST', '/admin/workspaces', values)
    save([workspace, ...workspaces.filter((item) => item.id !== workspace.id)])
    return workspace
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      const fields = (error.body as { fields?: DuplicateField[] } | null)?.fields ?? []
      throw new DuplicateError(fields)
    }
    throw error
  }
}

/** Does something to one workspace, then reads the list again. A failure shows a message (see api.ts). */
async function act(method: 'POST' | 'PATCH', id: string, action: string, body?: unknown) {
  try {
    const result = await api<{ mail?: 'sent' | 'failed' | 'not_configured' }>(method, `/admin/workspaces/${encodeURIComponent(id)}${action}`, body)
    if (result.mail && result.mail !== 'sent') showNotice(common.emailNotSent)
  } catch {
    // the message is already on screen
  }
  await loadWorkspaces().catch(() => undefined)
}

export const resendInvitation = (id: string) => void act('POST', id, '/invitation/resend')
export const revokeInvitation = (id: string) => void act('POST', id, '/invitation/revoke')
export const deactivateWorkspace = (id: string, reason: string) => void act('POST', id, '/deactivate', { reason })
export const reactivateWorkspace = (id: string) => void act('POST', id, '/reactivate')
/** A new email for a pending client cancels the old link and sends a new invitation. */
export const editWorkspace = (id: string, values: WorkspaceEdit) => void act('PATCH', id, '', values)
