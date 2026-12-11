import { formatDate } from '../formatDate'

/** Stand-in for the workspaces backend. Kept in memory; changes disappear on refresh. */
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

const toId = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')

type Sample = Omit<Workspace, 'id' | 'tenantId' | 'workspaceName' | 'contactName' | 'phone' | 'createdBy' | 'reference' | 'history'> & {
  workspaceName?: string
  contactName?: string
  reference?: string
}

// The nine clients shown in the design.
const designSamples: Sample[] = [
  { clientName: 'Meridian Studio', email: 'hello@meridianstudio.design', domain: 'meridianstudio.design', members: null, created: '2026-12-02', status: 'Pending', invitation: 'Sent', statusNote: 'Invitation sent · 71 h left' },
  { clientName: 'Kestrel Analytics', contactName: 'Marcus Ellery', reference: 'ws_8f3k2m19', email: 'ops@kestrel-analytics.co', domain: 'kestrel-analytics.co', members: null, created: '2026-12-01', status: 'Pending', invitation: 'Failed', statusNote: 'Delivery failed' },
  { clientName: 'Orchard & Pine', email: 'admin@orchardpine.com', domain: 'orchardpine.com', members: null, created: '2026-12-01', status: 'Pending', invitation: 'Sent', statusNote: 'Invitation sent · 52 h left' },
  { clientName: 'Halcyon Freight', email: 'pm@halcyonfreight.com', domain: 'halcyonfreight.com', members: 14, created: '2026-11-28', status: 'Active' },
  { clientName: 'Bluefin Retail', email: 'it@bluefinretail.com', domain: 'bluefinretail.com', members: null, created: '2026-11-25', status: 'Pending', invitation: 'Expired', statusNote: 'Link expired' },
  { clientName: 'Brightpath Clinics', workspaceName: 'Brightpath Ops', email: 'ops@brightpathclinics.org', domain: 'brightpathclinics.org', members: 32, created: '2026-11-12', status: 'Active' },
  { clientName: 'Torrent Labs', email: 'team@torrentlabs.io', domain: 'torrentlabs.io', members: 9, created: '2026-10-30', status: 'Active' },
  { clientName: 'Sable & Co', email: 'studio@sableandco.com', domain: '', members: 6, created: '2026-09-18', status: 'Inactive', statusNote: 'Deactivated 20 Nov' },
  { clientName: 'Ridgeway Legal', email: 'office@ridgewaylegal.com', domain: 'ridgewaylegal.com', members: 21, created: '2026-09-02', status: 'Active' },
]

// Invented clients that make up the 48 in the design: 39 active, 6 pending, 3 inactive.
const extraNames = [
  'Alder Logistics', 'Amber Dental', 'Aspen Robotics', 'Beacon Foods', 'Birch Media', 'Cedar Finance',
  'Clover Events', 'Cobalt Energy', 'Coral Travel', 'Crescent Homes', 'Delta Print', 'Ember Coffee',
  'Falcon Security', 'Fern Education', 'Flint Motors', 'Garnet Design', 'Harbor Marine', 'Hazel Books',
  'Indigo Health', 'Juniper Farms', 'Lark Music', 'Linden Homecare', 'Lotus Fitness', 'Maple Insurance',
  'Nimbus Cloud', 'Nova Optics', 'Oakwood Joinery', 'Onyx Games', 'Opal Beauty', 'Pebble Pets',
  'Quartz Mining', 'Raven Films', 'Sierra Outdoor', 'Slate Roofing', 'Summit Training', 'Tidal Sports',
  'Umber Ceramics', 'Vale Nursery', 'Willow Textiles',
]

function extraStatus(index: number): WorkspaceStatus {
  if (index === 2 || index === 9) return 'Pending'
  return index === 17 || index === 30 ? 'Inactive' : 'Active'
}

const extraSamples: Sample[] = extraNames.map((clientName, index) => {
  const domain = `${toId(clientName)}.example`
  const status = extraStatus(index)
  return {
    clientName,
    email: `office@${domain}`,
    domain,
    members: status === 'Pending' ? null : 4 + ((index * 7) % 30),
    created: new Date(Date.UTC(2026, 7, 28 - index * 6)).toISOString().slice(0, 10),
    status,
    ...(status === 'Pending' && { invitation: 'Sent', statusNote: 'Invitation sent · 24 h left' }),
    ...(status === 'Inactive' && { statusNote: 'Deactivated 3 Oct' }),
  }
})

const SAMPLE_ADMIN = 'Jordan Sato'

/** An invented but always identical ID for each client. */
function toReference(name: string) {
  let hash = 7
  for (const letter of name) hash = (hash * 31 + (letter.codePointAt(0) ?? 0)) % 2_821_109_907_456
  return `ws_${hash.toString(36).padStart(8, '0')}`
}

function sampleHistory({ clientName, created, status, invitation, statusNote }: Sample): HistoryEntry[] {
  const date = formatDate(created)
  const sentAt = clientName === 'Kestrel Analytics' ? `${date}, 10:41` : date
  const history: HistoryEntry[] = [
    { kind: 'sent', title: 'Invitation sent', detail: `${sentAt} · by ${SAMPLE_ADMIN}` },
    { kind: 'created', title: 'Workspace created', detail: `${sentAt} · by ${SAMPLE_ADMIN}` },
  ]
  if (invitation === 'Failed') {
    history.unshift({ kind: 'stopped', title: 'Delivery failed', detail: `${date}, 10:42 · 550 mailbox not found` })
  }
  if (invitation === 'Expired') {
    history.unshift({ kind: 'stopped', title: 'Link expired', detail: 'Not accepted within 72 hours' })
  }
  if (status !== 'Pending') history.unshift({ kind: 'done', title: 'Invitation accepted', detail: 'Onboarding complete' })
  if (status === 'Inactive') history.unshift({ kind: 'stopped', title: 'Workspace deactivated', detail: statusNote ?? '' })
  return history
}

// Halcyon Freight, the sample client of the Phase 2 designs, is 1001. The others follow in list order.
const tenantOrder = ['Halcyon Freight', ...[...designSamples, ...extraSamples].map((sample) => sample.clientName).filter((name) => name !== 'Halcyon Freight')]
const toSampleTenantId = (clientName: string) => String(1001 + tenantOrder.indexOf(clientName))

let workspaces: readonly Workspace[] = [...designSamples, ...extraSamples].map((sample) => ({
  ...sample,
  id: toId(sample.clientName),
  tenantId: toSampleTenantId(sample.clientName),
  workspaceName: sample.workspaceName ?? sample.clientName,
  contactName: sample.contactName ?? '',
  phone: '',
  createdBy: SAMPLE_ADMIN,
  reference: sample.reference ?? toReference(sample.clientName),
  history: sampleHistory(sample),
}))

const listeners = new Set<() => void>()

export function subscribeToWorkspaces(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const getWorkspaces = () => workspaces

/** Fields already used by another client. Capital letters do not matter. */
export function findDuplicates(values: Pick<NewWorkspace, DuplicateField>, exceptId?: string): DuplicateField[] {
  const isSame = (a: string, b: string) => a !== '' && a.trim().toLowerCase() === b.trim().toLowerCase()
  const fields: DuplicateField[] = ['clientName', 'domain', 'email']
  return fields.filter((field) => workspaces.some((workspace) => workspace.id !== exceptId && isSame(workspace[field], values[field])))
}

const freshInvitation = { status: 'Pending', invitation: 'Sent', statusNote: 'Invitation sent · 72 h left' } as const

function timeNow() {
  const now = new Date()
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${formatDate(todayIso())}, ${time}`
}

/** Today's date where the user is, as year-month-day. */
function todayIso() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

function save(next: readonly Workspace[]) {
  workspaces = next
  listeners.forEach((listener) => listener())
}

function change(id: string, getChanges: (workspace: Workspace) => Partial<Workspace>, entry?: HistoryEntry) {
  save(
    workspaces.map((workspace) =>
      workspace.id === id
        ? { ...workspace, ...getChanges(workspace), history: entry ? [entry, ...workspace.history] : workspace.history }
        : workspace,
    ),
  )
}

export function resendInvitation(id: string, by: string) {
  const detail = `${timeNow()} · by ${by} · expires in 72 h`
  change(id, () => freshInvitation, { kind: 'sent', title: 'Invitation resent', detail })
}

export function revokeInvitation(id: string, by: string) {
  change(id, () => ({ invitation: 'Revoked', statusNote: 'Invitation revoked' }), {
    kind: 'stopped',
    title: 'Invitation revoked',
    detail: `${timeNow()} · by ${by}`,
  })
}

/** A new email for a pending client cancels the old link and sends a new invitation. */
export function editWorkspace(id: string, values: WorkspaceEdit, by: string) {
  const previous = workspaces.find((workspace) => workspace.id === id)
  if (!previous) return
  const canChangeEmail = previous.status === 'Pending'
  change(id, () => ({ ...values, email: canChangeEmail ? values.email : previous.email }))
  if (canChangeEmail && values.email !== previous.email) resendInvitation(id, by)
}

export function deactivateWorkspace(id: string, reason: string, by: string) {
  change(
    id,
    () => ({
      status: 'Inactive',
      invitation: undefined,
      statusNote: `Deactivated ${formatDate(todayIso()).replace(/ \d{4}$/, '')}`,
    }),
    { kind: 'stopped', title: 'Workspace deactivated', detail: `${timeNow()} · by ${by} · ${reason}` },
  )
}

/** Back to Active, or to Pending with a fresh invitation if onboarding was never finished. */
export function reactivateWorkspace(id: string, by: string) {
  change(
    id,
    ({ members }) =>
      members === null ? freshInvitation : { status: 'Active', invitation: undefined, statusNote: undefined },
    { kind: 'done', title: 'Workspace reactivated', detail: `${timeNow()} · by ${by}` },
  )
  if (workspaces.find((workspace) => workspace.id === id)?.status === 'Pending') resendInvitation(id, by)
}

export async function createWorkspace(values: NewWorkspace, by: string): Promise<Workspace> {
  await new Promise((resolve) => setTimeout(resolve, 400))
  const workspace: Workspace = {
    ...values,
    id: `${toId(values.clientName)}-${workspaces.length + 1}`,
    tenantId: String(Math.max(...workspaces.map((item) => Number(item.tenantId))) + 1),
    members: null,
    createdBy: by,
    reference: toReference(values.clientName),
    history: [
      { kind: 'sent', title: 'Invitation sent', detail: `${timeNow()} · by ${by}` },
      { kind: 'created', title: 'Workspace created', detail: `${timeNow()} · by ${by}` },
    ],
    created: todayIso(),
    status: 'Pending',
    invitation: 'Sent',
    statusNote: freshInvitation.statusNote,
  }
  save([workspace, ...workspaces])
  return workspace
}
