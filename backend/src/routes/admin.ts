import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ADMIN_ACTIONS, adminAudit } from '../adminAudit.js'
import { currentUser } from '../auth/sessions.js'
import { adminPool, tenantPool } from '../db/pools.js'
import { notifyAdmins } from '../adminNotify.js'
import { createWorkspace, findDuplicates, issueInvitation, loadWorkspaceFacts, type WorkspaceFacts } from '../db/workspaces.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Only a signed-in Platform Admin may call the /api/admin routes. Returns the admin's id, or null after answering. */
export async function requirePlatformAdmin(request: FastifyRequest, reply: FastifyReply): Promise<{ id: string } | null> {
  const user = await currentUser(request)
  if (user?.role === 'platform_admin' && user.adminId) return { id: user.adminId }
  reply.code(user ? 403 : 401).send({ error: user ? 'forbidden' : 'not_signed_in' })
  return null
}

const hoursLeft = (date: Date) => Math.max(0, Math.round((date.getTime() - Date.now()) / 3_600_000))

function ago(date: Date): string {
  const hours = Math.floor((Date.now() - date.getTime()) / 3_600_000)
  if (hours < 1) return 'less than an hour ago'
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  return `${Math.floor(hours / 24)} days ago`
}

const shortDate = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const isoDay = (date: Date) => date.toISOString().slice(0, 10)

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('')

/** A workspace in the shape the front end's Workspace type expects. */
function toWorkspace(facts: WorkspaceFacts, invitationMail?: 'sent' | 'failed' | 'not_configured') {
  const created = isoDay(facts.createdAt)
  const history: { kind: string; title: string; detail: string }[] = [{ kind: 'created', title: 'Workspace created', detail: created }]
  if (facts.invitation) history.unshift({ kind: 'sent', title: 'Invitation sent', detail: created })
  if (facts.status !== 'Pending' && facts.suspendedAt === null) history.unshift({ kind: 'done', title: 'Invitation accepted', detail: 'Onboarding complete' })
  if (facts.suspendedAt) history.unshift({ kind: 'stopped', title: 'Workspace deactivated', detail: isoDay(facts.suspendedAt) })

  let invitation: 'Sent' | 'Failed' | 'Expired' | 'Revoked' | undefined = facts.invitation?.state
  let statusNote: string | undefined
  if (facts.status === 'Pending' && facts.invitation) {
    statusNote =
      facts.invitation.state === 'Sent'
        ? `Invitation sent · ${hoursLeft(facts.invitation.expiresAt)} h left`
        : facts.invitation.state === 'Expired'
          ? 'Link expired'
          : 'Invitation revoked'
  }
  if (facts.suspendedAt) statusNote = `Deactivated ${shortDate(facts.suspendedAt)}`
  // Told only to the admin who just created it: whether the email really went out.
  if (invitationMail && invitationMail !== 'sent') {
    invitation = 'Failed'
    statusNote = invitationMail === 'not_configured' ? 'Email is not set up · link is in the backend console' : 'Delivery failed'
  }

  return {
    id: facts.slug,
    tenantId: String(facts.publicRef),
    clientName: facts.name,
    workspaceName: facts.workspaceName,
    email: facts.contactEmail,
    contactName: facts.contactName,
    phone: facts.phone,
    domain: facts.domain,
    members: facts.members,
    created,
    createdBy: '',
    reference: `ws_${facts.id.slice(0, 8)}`,
    history,
    status: facts.status,
    ...(invitation && facts.status !== 'Active' && { invitation }),
    ...(statusNote && { statusNote }),
  }
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DOMAIN = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i

/** The workspace named in the address, for a signed-in Platform Admin. Answers itself when there is none. */
async function workspaceFor(request: FastifyRequest, reply: FastifyReply) {
  const admin = await requirePlatformAdmin(request, reply)
  if (!admin) return null
  const { slug } = request.params as { slug: string }
  const facts = (await loadWorkspaceFacts()).find((item) => item.slug === slug)
  const database = facts && (await adminPool.query<{ db_name: string | null; db_ready: boolean }>('SELECT db_name, db_ready FROM tenants WHERE id = $1', [facts.id])).rows[0]
  if (!facts || !database?.db_name || !database.db_ready) {
    reply.code(404).send({ error: 'not_found' })
    return null
  }
  return { request, adminId: admin.id, facts, pool: tenantPool(database.db_name) }
}

type Found = NonNullable<Awaited<ReturnType<typeof workspaceFor>>>

/** Tells the admins how an invitation email went. */
const noticeInvitation = (slug: string, client: string, email: string, mail: string) =>
  mail !== 'sent'
    ? notifyAdmins({ kind: 'failed', title: 'Invitation failed', body: `The invitation to ${email} for ${client} could not be delivered.`, workspaceId: slug })
    : notifyAdmins({ kind: 'sent', title: 'Invitation sent', body: `An invitation was sent to ${email} for ${client}.`, workspaceId: slug })

const noticeStatus = (slug: string, client: string, word: 'deactivated' | 'reactivated') =>
  notifyAdmins({ kind: 'workspace', event: 'Workspace Deactivated / Reactivated', title: `Workspace ${word}`, body: `${client} was ${word}.`, workspaceId: slug })

/** A new link for a workspace that is still waiting for its first admin. */
async function sendAgain({ request, adminId, facts, pool }: Found, email = facts.contactEmail) {
  const { mail } = await issueInvitation({ pool, tenantId: facts.id, publicRef: facts.publicRef, email, name: facts.contactName, workspaceName: facts.workspaceName })
  await adminAudit(request, { adminId, tenantId: facts.id, action: 'invitation.sent', target: email })
  await noticeInvitation(facts.slug, facts.name, email, mail)
  return mail
}

export async function adminRoutes(app: FastifyInstance) {
  app.post('/api/admin/workspaces/:slug/deactivate', async (request, reply) => {
    const found = await workspaceFor(request, reply)
    if (!found) return
    const reason = text((request.body as Record<string, unknown> | undefined)?.reason, 500)
    await adminPool.query('UPDATE tenants SET suspended_at = now() WHERE id = $1 AND suspended_at IS NULL', [found.facts.id])
    await found.pool.query('DELETE FROM sessions') // everyone in the client is signed out at once
    await adminAudit(request, { adminId: found.adminId, tenantId: found.facts.id, action: 'tenant.suspended', target: found.facts.name, change: reason })
    await noticeStatus(found.facts.slug, found.facts.name, 'deactivated')
    return { ok: true }
  })

  app.post('/api/admin/workspaces/:slug/reactivate', async (request, reply) => {
    const found = await workspaceFor(request, reply)
    if (!found) return
    await adminPool.query('UPDATE tenants SET suspended_at = NULL WHERE id = $1', [found.facts.id])
    await adminAudit(request, { adminId: found.adminId, tenantId: found.facts.id, action: 'tenant.reactivated', target: found.facts.name })
    await noticeStatus(found.facts.slug, found.facts.name, 'reactivated')
    // Onboarding was never finished: the old link may have run out, so a fresh one is sent.
    const mail = found.facts.members === null && found.facts.contactEmail ? await sendAgain(found) : undefined
    return { ok: true, mail }
  })

  app.post('/api/admin/workspaces/:slug/invitation/resend', async (request, reply) => {
    const found = await workspaceFor(request, reply)
    if (!found) return
    if (found.facts.status !== 'Pending' || !found.facts.contactEmail) return reply.code(400).send({ error: 'invalid_request' })
    return { ok: true, mail: await sendAgain(found) }
  })

  app.post('/api/admin/workspaces/:slug/invitation/revoke', async (request, reply) => {
    const found = await workspaceFor(request, reply)
    if (!found) return
    await found.pool.query("UPDATE invitations SET revoked_at = now() WHERE role = 'ADMIN' AND accepted_at IS NULL AND revoked_at IS NULL")
    await adminAudit(request, { adminId: found.adminId, tenantId: found.facts.id, action: 'invitation.revoked', target: found.facts.contactEmail })
    return { ok: true }
  })

  /** Edit. The contact email can only change while Pending; the new address then gets a new invitation. */
  app.patch('/api/admin/workspaces/:slug', async (request, reply) => {
    const found = await workspaceFor(request, reply)
    if (!found) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const isPending = found.facts.members === null
    const input = {
      name: text(body.clientName, 100),
      workspaceName: text(body.workspaceName, 60),
      domain: text(body.domain, 100).toLowerCase(),
      phone: text(body.phone, 30),
      contactEmail: isPending ? text(body.email, 254).toLowerCase() : found.facts.contactEmail,
    }
    input.workspaceName ||= input.name
    const badEmail = isPending && !EMAIL.test(input.contactEmail)
    if (input.name.length < 2 || badEmail || (input.domain && !DOMAIN.test(input.domain))) return reply.code(400).send({ error: 'invalid_request' })
    const fields = await findDuplicates(input, found.facts.id)
    if (fields.length) return reply.code(409).send({ error: 'duplicate', fields })

    // The client database keeps the original name, so card names such as AL-146 never change.
    await adminPool.query('UPDATE tenants SET name = $1, workspace_name = $2, domain = $3, phone = $4, contact_email = $5 WHERE id = $6', [
      input.name, input.workspaceName, input.domain, input.phone, input.contactEmail, found.facts.id,
    ])
    await adminAudit(request, { adminId: found.adminId, tenantId: found.facts.id, action: 'tenant.updated', target: input.name })
    const emailChanged = isPending && input.contactEmail !== found.facts.contactEmail.toLowerCase()
    const mail = emailChanged ? await sendAgain({ ...found, facts: { ...found.facts, workspaceName: input.workspaceName } }, input.contactEmail) : undefined
    return { ok: true, mail }
  })

  /**
   * The workspace list. Status: Active = the first admin accepted the invitation, Pending = not yet,
   * Inactive = suspended. The schema records no email delivery status, so "Failed" is never shown here.
   */
  app.get('/api/admin/workspaces', async (request, reply) => {
    if (!(await requirePlatformAdmin(request, reply))) return
    return (await loadWorkspaceFacts()).map((facts) => toWorkspace(facts))
  })

  /** Create Workspace: saves the client, creates its database, and emails the first admin's invitation. */
  app.post('/api/admin/workspaces', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return

    const body = (request.body ?? {}) as Record<string, unknown>
    const input = {
      name: text(body.clientName, 100),
      workspaceName: text(body.workspaceName, 60),
      domain: text(body.domain, 100).toLowerCase(),
      contactName: text(body.contactName, 100),
      contactEmail: text(body.email, 254).toLowerCase(),
      phone: text(body.phone, 30),
    }
    input.workspaceName ||= input.name
    if (input.name.length < 2 || !EMAIL.test(input.contactEmail) || (input.domain && !DOMAIN.test(input.domain))) {
      return reply.code(400).send({ error: 'invalid_request' })
    }
    const fields = await findDuplicates(input)
    if (fields.length) return reply.code(409).send({ error: 'duplicate', fields })

    try {
      const created = await createWorkspace(input)
      await adminAudit(request, { adminId: admin.id, tenantId: created.tenantId, action: 'tenant.created', target: input.name })
      await adminAudit(request, { adminId: admin.id, tenantId: created.tenantId, action: 'invitation.sent', target: input.contactEmail })
      const facts = (await loadWorkspaceFacts()).find((item) => item.id === created.tenantId)
      if (!facts) throw new Error('The new workspace was not found')
      await notifyAdmins({ kind: 'workspace', title: 'Workspace created', body: `${input.name} was created.`, workspaceId: facts.slug })
      await noticeInvitation(facts.slug, input.name, input.contactEmail, created.mail)
      return toWorkspace(facts, created.mail)
    } catch (error) {
      request.log.error(error)
      // A name, domain or email taken by a request that arrived at the same moment.
      if ((error as { code?: string }).code === '23505') return reply.code(409).send({ error: 'duplicate', fields: [] })
      return reply.code(500).send({ error: 'server_error' })
    }
  })

  /**
   * Numbers for the Platform Admin dashboard. "Inactive 7+ days" needs a last-activity record, which the schema
   * does not have yet, so it is empty. "Failed" invitations are not recorded either, so only expired ones count.
   */
  app.get('/api/admin/dashboard', async (request, reply) => {
    if (!(await requirePlatformAdmin(request, reply))) return

    const all = await loadWorkspaceFacts()
    const count = (status: string) => all.filter((item) => item.status === status).length
    const recent = all.filter((item) => item.status === 'Active' && Date.now() - item.createdAt.getTime() < 30 * 86_400_000).length

    const year = new Date().getFullYear()
    const months = MONTHS.map((name, index) => ({
      name,
      count: all.filter((item) => item.createdAt.getUTCFullYear() === year && item.createdAt.getUTCMonth() === index).length,
    }))

    const pending = all.filter((item) => item.status === 'Pending')
    const expired = pending.filter((item) => item.invitation?.state === 'Expired')
    type Attention = { client: string; workspaceId: string; status: 'Expired' | 'Pending'; detail: string }
    const attention = pending
      .flatMap((item): Attention[] => {
        if (item.invitation?.state === 'Expired') {
          return [{ client: item.name, workspaceId: item.slug, status: 'Expired', detail: `Link expired ${ago(item.invitation.expiresAt)} · ${item.invitation.email}` }]
        }
        const detail = item.invitation ? `Invited ${ago(item.createdAt)} · expires in ${hoursLeft(item.invitation.expiresAt)} h` : 'Workspace is still being set up'
        return [{ client: item.name, workspaceId: item.slug, status: 'Pending', detail }]
      })
      .slice(0, 5)

    const { rows: log } = await adminPool.query<{ action: string; at: Date; admin_name: string | null; tenant_name: string | null }>(
      `SELECT l.action, l.at, a.name AS admin_name, coalesce(t.name, l.detail->>'target') AS tenant_name
         FROM audit_log l
         LEFT JOIN platform_admins a ON a.id = l.admin_id
         LEFT JOIN tenants t ON t.id = l.tenant_id
        ORDER BY l.at DESC, l.id DESC
        LIMIT 5`,
    )
    const activity = log.map((row) => ({
      initials: row.admin_name ? initialsOf(row.admin_name) : 'SY',
      isSystem: !row.admin_name,
      actor: row.admin_name ?? 'System:',
      action: ADMIN_ACTIONS[row.action]?.sentence ?? row.action,
      target: row.tenant_name ?? '',
      kind: row.action,
      at: row.at.toISOString(),
    }))

    return {
      clients: { active: count('Active'), pending: count('Pending'), inactive: count('Inactive'), recentlyActivated: recent },
      invitations: { failed: 0, expired: expired.length },
      growth: { year, months },
      attention,
      activity,
      inactiveUsers: [],
    }
  })
}
