// Admin Users (requirements 2.8). Every admin has the same access, and at least one always stays active.
import { randomBytes } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { notifyAdmins } from '../adminNotify.js'
import { adminAudit } from '../adminAudit.js'
import { config } from '../config.js'
import { adminPool } from '../db/pools.js'
import { hashToken, INVITATION_HOURS } from '../db/workspaces.js'
import { sendAdminInvitationEmail } from '../mail.js'
import { requirePlatformAdmin } from './admin.js'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const emailIn = (request: FastifyRequest) => {
  const { email } = (request.body ?? {}) as { email?: unknown }
  return typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : ''
}

/** A new link for this person. Any earlier one stops working. */
async function sendInvitation(email: string, name: string, invitedBy: string) {
  // "a." marks a Platform Admin link; a workspace link starts with the client number.
  const token = `a.${randomBytes(32).toString('base64url')}`
  await adminPool.query('UPDATE admin_invitations SET revoked_at = now() WHERE email = $1 AND accepted_at IS NULL AND revoked_at IS NULL', [email])
  await adminPool.query(
    `INSERT INTO admin_invitations (email, name, token_hash, invited_by, expires_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(hours => $5))`,
    [email, name, hashToken(token), invitedBy, INVITATION_HOURS],
  )
  return sendAdminInvitationEmail({ to: email, name, link: `${config.appUrl}/invite/${token}`, hours: INVITATION_HOURS })
}

const openInvitation = async (email: string) =>
  (await adminPool.query<{ name: string }>('SELECT name FROM admin_invitations WHERE email = $1 AND accepted_at IS NULL AND revoked_at IS NULL', [email])).rows[0]

export async function adminUserRoutes(app: FastifyInstance) {
  app.get('/api/admin/users', async (request, reply) => {
    if (!(await requirePlatformAdmin(request, reply))) return
    const admins = await adminPool.query<{ name: string; email: string; status: string; mfa_since: Date | null; last_sign_in: Date | null }>(
      `SELECT a.name, a.email, a.status, a.mfa_since,
              (SELECT max(l.at) FROM audit_log l WHERE l.admin_id = a.id AND l.action IN ('admin.signed_in', 'admin.joined')) AS last_sign_in
         FROM platform_admins a ORDER BY a.created_at, a.email`,
    )
    const invited = await adminPool.query<{ name: string; email: string }>(
      'SELECT name, email FROM admin_invitations WHERE accepted_at IS NULL AND revoked_at IS NULL ORDER BY created_at',
    )
    return [
      ...admins.rows.map((row) => ({
        name: row.name,
        email: row.email,
        status: row.status === 'active' ? 'Active' : 'Inactive',
        mfaSince: row.mfa_since?.toISOString().slice(0, 10) ?? null,
        lastSignIn: row.last_sign_in?.getTime() ?? null,
      })),
      ...invited.rows.map((row) => ({ name: row.name, email: row.email, status: 'Invited', mfaSince: null, lastSignIn: null })),
    ]
  })

  app.post('/api/admin/users/invite', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return
    const email = emailIn(request)
    const rawName = (request.body as { name?: unknown } | undefined)?.name
    const name = typeof rawName === 'string' ? rawName.trim().slice(0, 100) : ''
    if (!name || !EMAIL.test(email)) return reply.code(400).send({ error: 'invalid_request' })

    // Sign-in looks for a Platform Admin first, so a client person's email would take over their sign-in.
    const taken = await adminPool.query(
      `SELECT 1 FROM platform_admins WHERE email = $1
       UNION ALL SELECT 1 FROM client_logins WHERE email = $1
       UNION ALL SELECT 1 FROM tenants WHERE lower(contact_email) = $1`,
      [email],
    )
    if (taken.rowCount || (await openInvitation(email))) return reply.code(409).send({ error: 'email_used' })

    const mail = await sendInvitation(email, name, admin.id)
    await adminAudit(request, { adminId: admin.id, action: 'admin.invited', target: email })
    return { ok: true, mail }
  })

  app.post('/api/admin/users/resend', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return
    const email = emailIn(request)
    const invitation = await openInvitation(email)
    if (!invitation) return reply.code(404).send({ error: 'not_found' })
    const mail = await sendInvitation(email, invitation.name, admin.id)
    await adminAudit(request, { adminId: admin.id, action: 'admin.invited', target: email, change: 'Invitation resent' })
    return { ok: true, mail }
  })

  app.post('/api/admin/users/revoke', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return
    const email = emailIn(request)
    const result = await adminPool.query('UPDATE admin_invitations SET revoked_at = now() WHERE email = $1 AND accepted_at IS NULL AND revoked_at IS NULL', [email])
    if (!result.rowCount) return reply.code(404).send({ error: 'not_found' })
    await adminAudit(request, { adminId: admin.id, action: 'admin.invitation_revoked', target: email })
    return { ok: true }
  })

  app.post('/api/admin/users/deactivate', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return
    const email = emailIn(request)
    const connection = await adminPool.connect()
    try {
      await connection.query('BEGIN')
      // Locked, so two admins cannot deactivate each other at the same moment.
      const { rows } = await connection.query<{ id: string; email: string }>(`SELECT id, email FROM platform_admins WHERE status = 'active' FOR UPDATE`)
      const target = rows.find((row) => row.email === email)
      if (!target || !rows.some((row) => row.id === admin.id) || target.id === admin.id) {
        await connection.query('ROLLBACK')
        return reply.code(400).send({ error: 'invalid_request' })
      }
      await connection.query(`UPDATE platform_admins SET status = 'inactive' WHERE id = $1`, [target.id])
      await connection.query('DELETE FROM admin_sessions WHERE admin_id = $1', [target.id])
      await connection.query('COMMIT')
    } catch (error) {
      await connection.query('ROLLBACK')
      throw error
    } finally {
      connection.release()
    }
    await adminAudit(request, { adminId: admin.id, action: 'admin.deactivated', target: email })
    return { ok: true }
  })

  app.post('/api/admin/users/reactivate', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return
    const email = emailIn(request)
    const result = await adminPool.query(`UPDATE platform_admins SET status = 'active' WHERE email = $1 AND status <> 'active'`, [email])
    if (!result.rowCount) return reply.code(404).send({ error: 'not_found' })
    await adminAudit(request, { adminId: admin.id, action: 'admin.reactivated', target: email })
    return { ok: true }
  })

  /** The authenticator is set up again at the next sign-in; old codes and every session stop working now. */
  app.post('/api/admin/users/reset-mfa', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return
    const email = emailIn(request)
    const target = (
      await adminPool.query<{ id: string }>(
        'UPDATE platform_admins SET totp_secret = NULL, totp_last_step = NULL, mfa_since = NULL WHERE email = $1 RETURNING id',
        [email],
      )
    ).rows[0]
    if (!target) return reply.code(404).send({ error: 'not_found' })
    await adminAudit(request, { adminId: admin.id, action: 'admin.mfa_reset', target: email })
    await notifyAdmins({ kind: 'security', title: 'Admin MFA reset', body: `The authenticator of ${email} was reset.` })
    await adminPool.query('DELETE FROM admin_recovery_codes WHERE admin_id = $1', [target.id])
    await adminPool.query('DELETE FROM admin_sessions WHERE admin_id = $1', [target.id])
    return { ok: true }
  })
}
