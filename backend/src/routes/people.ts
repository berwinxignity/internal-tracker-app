// A Workspace Admin invites people and removes them. The invited person joins through routes/invitations.ts.
import { randomBytes } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { audit } from '../audit.js'
import { config } from '../config.js'
import { adminPool } from '../db/pools.js'
import { hashToken } from '../db/workspaces.js'
import { workspaceNameOf } from '../auth/sessions.js'
import { sendInvitationEmail, type MailResult } from '../mail.js'
import { asText, forbid, isUuid, notFound, requireTenant, type Ctx } from './workspace.js'

export const LINK_HOURS = 72
const MAX_RESENDS_PER_DAY = 5
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The client number at the start tells the backend which database to open. */
const newToken = (tenantRef: number) => `${tenantRef}.${randomBytes(32).toString('base64url')}`

async function send(ctx: Ctx, id: string, email: string, name: string, token: string): Promise<MailResult> {
  const details = (
    await ctx.pool.query<{ role: string; invited_by: string; boards: string[] }>(
      `SELECT i.role, u.name AS invited_by,
              coalesce((SELECT array_agg(b.title ORDER BY b.title) FROM invitation_board_grants g JOIN boards b ON b.id = g.board_id WHERE g.invitation_id = i.id), '{}') AS boards
         FROM invitations i JOIN users u ON u.id = i.created_by WHERE i.id = $1`,
      [id],
    )
  ).rows[0]!
  const mail = await sendInvitationEmail({
    to: email,
    name,
    workspaceName: await workspaceNameOf(ctx.tenantRef),
    link: `${config.appUrl}/invite/${token}`,
    hours: LINK_HOURS,
    member: { invitedBy: details.invited_by, role: details.role === 'ADMIN' ? 'Workspace Admin' : 'User', boards: details.boards },
  })
  await ctx.pool.query('UPDATE invitations SET send_failed = $2 WHERE id = $1', [id, mail === 'failed'])
  return mail
}

/** One email belongs to one account on the whole platform (requirements 5.2). */
async function isEmailTaken(ctx: Ctx, email: string) {
  const elsewhere = await adminPool.query(
    'SELECT 1 FROM client_logins WHERE lower(email) = $1 UNION ALL SELECT 1 FROM platform_admins WHERE lower(email) = $1',
    [email],
  )
  if (elsewhere.rowCount) return true
  const invited = await ctx.pool.query(
    'SELECT 1 FROM invitations WHERE lower(email) = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()',
    [email],
  )
  return Boolean(invited.rowCount)
}

async function adminOnly(...args: Parameters<typeof requireTenant>) {
  const ctx = await requireTenant(...args)
  if (ctx && !ctx.isAdmin) {
    forbid(args[1])
    return null
  }
  return ctx
}

export async function peopleRoutes(app: FastifyInstance) {
  app.get('/api/workspace/invitations', async (request, reply) => {
    const ctx = await adminOnly(request, reply)
    if (!ctx) return
    // The first admin's invitation (sent by the platform, no author) is not listed.
    const { rows } = await ctx.pool.query<{
      id: string; email: string; name: string; role: string; expires_at: Date; accepted_at: Date | null; revoked_at: Date | null
      resent_at: Date[]; send_failed: boolean; revoked_by: string | null; board_ids: string[]
    }>(
      `SELECT i.id, i.email, i.name, i.role, i.expires_at, i.accepted_at, i.revoked_at, i.resent_at, i.send_failed,
              (SELECT u.name FROM users u WHERE u.id = i.revoked_by) AS revoked_by,
              coalesce((SELECT array_agg(g.board_id) FROM invitation_board_grants g WHERE g.invitation_id = i.id), '{}') AS board_ids
         FROM invitations i WHERE i.created_by IS NOT NULL ORDER BY i.created_at DESC`,
    )
    return rows.map((row) => ({
      id: row.id,
      tenantId: String(ctx.tenantRef),
      email: row.email,
      name: row.name,
      role: row.role === 'ADMIN' ? 'Workspace Admin' : 'User',
      boardIds: row.board_ids,
      status: row.accepted_at ? 'Accepted' : row.revoked_at ? 'Revoked' : 'Pending',
      sentAt: new Date(row.expires_at.getTime() - LINK_HOURS * 3_600_000),
      resentAt: row.resent_at,
      hasFailed: row.send_failed,
      ...(row.revoked_by && { revokedBy: row.revoked_by }),
    }))
  })

  app.post('/api/workspace/invitations', async (request, reply) => {
    const ctx = await adminOnly(request, reply)
    if (!ctx) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const email = asText(body.email, 254).toLowerCase()
    const name = asText(body.name, 100)
    const role = body.role === 'Workspace Admin' ? 'ADMIN' : 'MEMBER'
    const boardIds = role === 'MEMBER' && Array.isArray(body.boardIds) ? body.boardIds.filter(isUuid) : []
    if (!EMAIL.test(email)) return reply.code(400).send({ error: 'invalid_request' })
    if (await isEmailTaken(ctx, email)) return reply.code(409).send({ error: 'duplicate' })

    const token = newToken(ctx.tenantRef)
    const client = await ctx.pool.connect()
    let id: string
    try {
      await client.query('BEGIN')
      id = (
        await client.query<{ id: string }>(
          `INSERT INTO invitations (tenant_id, email, name, role, token_hash, expires_at, created_by)
           VALUES ($1, $2, $3, $4, $5, now() + make_interval(hours => $6), $7) RETURNING id`,
          [ctx.tenantId, email, name, role, hashToken(token), LINK_HOURS, ctx.userId],
        )
      ).rows[0]!.id
      await client.query(
        `INSERT INTO invitation_board_grants (invitation_id, tenant_id, board_id, board_role)
         SELECT $1, $2, b.id, 'CONTRIBUTOR' FROM boards b WHERE b.id = ANY($3::uuid[]) AND b.state <> 'deleted'`,
        [id, ctx.tenantId, boardIds],
      )
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'invitation.sent', target: email })
    return { mail: await send(ctx, id, email, name, token) }
  })

  /** A new link; the old one stops working. */
  app.post('/api/workspace/invitations/:id/resend', async (request, reply) => {
    const ctx = await adminOnly(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const token = newToken(ctx.tenantRef)
    const { rows } = await ctx.pool.query<{ email: string; name: string }>(
      `UPDATE invitations
          SET token_hash = $2, expires_at = now() + make_interval(hours => $3),
              resent_at = array_append(ARRAY(SELECT t FROM unnest(resent_at) t WHERE t > now() - interval '24 hours'), now())
        WHERE id = $1 AND created_by IS NOT NULL AND accepted_at IS NULL AND revoked_at IS NULL
          AND (SELECT count(*) FROM unnest(resent_at) t WHERE t > now() - interval '24 hours') < $4
        RETURNING email, name`,
      [id, hashToken(token), LINK_HOURS, MAX_RESENDS_PER_DAY],
    )
    const invitation = rows[0]
    if (!invitation) return reply.code(429).send({ error: 'too_many' })
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'invitation.resent', target: invitation.email })
    return { mail: await send(ctx, id, invitation.email, invitation.name, token) }
  })

  app.post('/api/workspace/invitations/:id/revoke', async (request, reply) => {
    const ctx = await adminOnly(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const { rows } = await ctx.pool.query<{ email: string }>(
      `UPDATE invitations SET revoked_at = now(), revoked_by = $2
        WHERE id = $1 AND created_by IS NOT NULL AND accepted_at IS NULL AND revoked_at IS NULL RETURNING email`,
      [id, ctx.userId],
    )
    if (!rows[0]) return notFound(reply)
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'invitation.revoked', target: rows[0].email })
    return { ok: true }
  })

  /**
   * Removes a User for good (their history stays). Their open cards go to the chosen person, or to nobody,
   * and they are signed out at once. Workspace Admins cannot be removed here (the screen offers no way).
   */
  app.post('/api/workspace/members/:id/remove', async (request, reply) => {
    const ctx = await adminOnly(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    const { replacementId } = (request.body ?? {}) as { replacementId?: unknown }
    if (!isUuid(id)) return notFound(reply)
    const member = (
      await ctx.pool.query<{ name: string; email: string }>(
        `SELECT u.name, u.email FROM users u JOIN tenant_memberships m ON m.user_id = u.id
          WHERE u.id = $1 AND m.tenant_role = 'MEMBER' AND m.status <> 'removed'`,
        [id],
      )
    ).rows[0]
    if (!member) return notFound(reply)

    const client = await ctx.pool.connect()
    try {
      await client.query('BEGIN')
      const open = `SELECT a.card_id FROM card_assignees a
                      JOIN cards c ON c.id = a.card_id JOIN board_columns s ON s.id = c.column_id
                     WHERE a.user_id = $1 AND s.kind <> 'done' AND c.deleted_at IS NULL`
      if (isUuid(replacementId) && replacementId !== id) {
        // Only someone who can open the card's board may take it over.
        await client.query(
          `INSERT INTO card_assignees (tenant_id, card_id, user_id)
           SELECT c.tenant_id, c.id, $2 FROM cards c
            WHERE c.id IN (${open})
              AND EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.user_id = $2 AND m.status = 'active'
                            AND (m.tenant_role = 'ADMIN' OR EXISTS (SELECT 1 FROM board_memberships b WHERE b.board_id = c.board_id AND b.user_id = $2)))
           ON CONFLICT DO NOTHING`,
          [id, replacementId],
        )
      }
      await client.query(`DELETE FROM card_assignees WHERE user_id = $1 AND card_id IN (${open})`, [id])
      await client.query('DELETE FROM board_memberships WHERE user_id = $1', [id])
      await client.query("UPDATE tenant_memberships SET status = 'removed' WHERE user_id = $1", [id])
      await client.query('DELETE FROM sessions WHERE user_id = $1', [id])
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
    // Frees the email: it can be invited again.
    await adminPool.query('DELETE FROM client_logins WHERE tenant_id = $1 AND lower(email) = lower($2)', [await adminTenantId(ctx.tenantRef), member.email])
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'member.removed', target: member.name, change: 'Removed from the workspace' })
    return { ok: true }
  })
}

const adminTenantId = async (tenantRef: number) =>
  (await adminPool.query<{ id: string }>('SELECT id FROM tenants WHERE public_ref = $1', [tenantRef])).rows[0]?.id
