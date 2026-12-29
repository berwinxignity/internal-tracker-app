import type { FastifyInstance } from 'fastify'
import type pg from 'pg'
import { adminAudit } from '../adminAudit.js'
import { notifyAdmins } from '../adminNotify.js'
import { clearFailures, isLocked, recordFailure } from '../auth/attempts.js'
import { hashPassword, MIN_PASSWORD_LENGTH } from '../auth/password.js'
import { groupKey, qrAsPath } from '../auth/qr.js'
import { newRecoveryCodes, saveRecoveryCodes } from '../auth/recovery.js'
import { seal, unseal } from '../auth/seal.js'
import { roleOf, startAdminSession, startTenantSession } from '../auth/sessions.js'
import { newSecret, otpauthUri, verifyTotp } from '../auth/totp.js'
import { adminPool, poolForTenantRef } from '../db/pools.js'
import { hashToken } from '../db/workspaces.js'

interface InvitationRow {
  id: string
  tenant_id: string
  email: string
  name: string
  role: string
}

interface Found {
  pool: pg.Pool
  tenantRef: number
  invitation: InvitationRow & { expires_at: Date }
  workspaceName: string
}

/** Finds an invitation that can still be used. The client number is the start of the token: "1001.xxxx". */
async function findInvitation(token: unknown): Promise<Found | null> {
  if (typeof token !== 'string' || token.length > 200) return null
  const match = /^(\d{1,15})\./.exec(token)
  if (!match) return null
  const tenantRef = Number(match[1])
  const pool = await poolForTenantRef(tenantRef, true)
  if (!pool) return null
  const invitation = (
    await pool.query<InvitationRow & { expires_at: Date }>(
      `SELECT id, tenant_id, email, name, role, expires_at FROM invitations
        WHERE token_hash = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()`,
      [hashToken(token)],
    )
  ).rows[0]
  if (!invitation) return null
  const tenant = (await adminPool.query<{ name: string; workspace_name: string | null }>('SELECT name, workspace_name FROM tenants WHERE public_ref = $1', [tenantRef])).rows[0]
  return { pool, tenantRef, invitation, workspaceName: tenant?.workspace_name || tenant?.name || '' }
}

interface Pending {
  token: string
  name: string
  workspaceName: string
  passwordHash: string
  secret: string
}

const EXPIRED = { error: 'invalid_link', message: 'This invitation link is not valid any more.' }
const PLATFORM_NAME = 'Platform Admin'

interface AdminInvitation {
  id: string
  email: string
  name: string
  invited_by: string | null
  expires_at: Date
}

/** A Platform Admin link starts with "a."; it is kept in the admin database. */
async function findAdminInvitation(token: unknown): Promise<AdminInvitation | null> {
  if (typeof token !== 'string' || token.length > 200 || !token.startsWith('a.')) return null
  const { rows } = await adminPool.query<AdminInvitation>(
    `SELECT id, email, name, invited_by, expires_at FROM admin_invitations
      WHERE token_hash = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()`,
    [hashToken(token)],
  )
  return rows[0] ?? null
}

const hoursLeft = (until: Date) => Math.max(1, Math.ceil((until.getTime() - Date.now()) / 3_600_000))

/**
 * Accepting an invitation, in three calls that follow the onboarding screens:
 *   GET  /api/invitations/:token           is the link still good? (shows the workspace and email)
 *   POST /api/invitations/:token/start     name + password -> the authenticator QR code and key
 *   POST /api/invitations/:token/complete  the 6-digit code -> account created and signed in
 * Between start and complete nothing is stored: the choices travel in a sealed ticket.
 */
export async function invitationRoutes(app: FastifyInstance) {
  app.get('/api/invitations/:token', async (request, reply) => {
    const { token } = request.params as { token: string }
    const admin = await findAdminInvitation(token)
    if (admin) return { workspaceName: PLATFORM_NAME, name: admin.name, email: admin.email, role: 'PLATFORM', hoursLeft: hoursLeft(admin.expires_at) }
    const found = await findInvitation(token)
    if (!found) return reply.code(404).send(EXPIRED)
    // Set for people an admin of the workspace invited; the first admin's invitation comes from the platform.
    const inviter = (await found.pool.query<{ name: string }>('SELECT u.name FROM invitations i JOIN users u ON u.id = i.created_by WHERE i.id = $1', [found.invitation.id])).rows[0]
    return {
      ...(inviter && { invitedBy: inviter.name }),
      workspaceName: found.workspaceName,
      name: found.invitation.name,
      email: found.invitation.email,
      role: found.invitation.role,
      hoursLeft: hoursLeft(found.invitation.expires_at),
    }
  })

  app.post('/api/invitations/:token/start', async (request, reply) => {
    const token = (request.params as { token: string }).token
    const admin = await findAdminInvitation(token)
    const found = admin ? null : await findInvitation(token)
    const invitation = admin ?? found?.invitation
    if (!invitation) return reply.code(404).send(EXPIRED)

    const body = (request.body ?? {}) as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : ''
    // A Platform Admin has no workspace to name.
    const isJoining = found && (await found.pool.query('SELECT 1 FROM invitations WHERE id = $1 AND created_by IS NOT NULL', [found.invitation.id])).rowCount
    const workspaceName = !found ? PLATFORM_NAME : !isJoining && typeof body.workspaceName === 'string' ? body.workspaceName.trim() : found.workspaceName
    const password = typeof body.password === 'string' ? body.password : ''
    if (
      !name ||
      workspaceName.length < 2 ||
      workspaceName.length > 60 ||
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > 256 ||
      password.toLowerCase().includes(invitation.email.toLowerCase())
    ) {
      return reply.code(400).send({ error: 'invalid_request' })
    }

    const secret = newSecret()
    const pending: Pending = { token, name, workspaceName, passwordHash: await hashPassword(password), secret }
    return {
      ticket: seal(pending, 30),
      setupKey: groupKey(secret),
      ...qrAsPath(otpauthUri(invitation.email, secret, 'Internal Tracker')),
    }
  })

  app.post('/api/invitations/:token/complete', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>
    const pending = unseal<Pending>(body.ticket)
    const token = (request.params as { token: string }).token
    if (!pending || pending.token !== token || typeof body.code !== 'string') return reply.code(400).send({ error: 'invalid_request' })

    const admin = await findAdminInvitation(token)
    const found = admin ? null : await findInvitation(token)
    if (!admin && !found) return reply.code(404).send(EXPIRED)

    const key = `invite:${hashToken(token)}`
    if (isLocked(key)) return reply.code(429).send({ error: 'locked', message: 'Too many tries. Try again in 15 minutes.' })
    const step = verifyTotp(pending.secret, body.code.replace(/\s/g, ''), null)
    if (step === null) {
      return reply.code(recordFailure(key) ? 429 : 401).send(isLocked(key) ? { error: 'locked' } : { error: 'invalid' })
    }
    clearFailures(key)

    if (admin) {
      const connection = await adminPool.connect()
      let adminId: string
      try {
        await connection.query('BEGIN')
        const used = await connection.query('UPDATE admin_invitations SET accepted_at = now() WHERE id = $1 AND accepted_at IS NULL AND revoked_at IS NULL', [admin.id])
        if (used.rowCount !== 1) throw new Error('already_used')
        const created = await connection.query<{ id: string }>(
          `INSERT INTO platform_admins (email, name, password_hash, totp_secret, totp_last_step, mfa_since)
           VALUES ($1, $2, $3, $4, $5, now()) RETURNING id`,
          [admin.email, pending.name, pending.passwordHash, pending.secret, step],
        )
        adminId = created.rows[0]!.id
        await connection.query('COMMIT')
      } catch (error) {
        await connection.query('ROLLBACK')
        if ((error as Error).message === 'already_used' || (error as { code?: string }).code === '23505') return reply.code(404).send(EXPIRED)
        throw error
      } finally {
        connection.release()
      }
      const recoveryCodes = newRecoveryCodes()
      await saveRecoveryCodes(adminPool, 'admin', adminId, recoveryCodes)
      await startAdminSession(reply, adminId)
      await adminAudit(request, { adminId, action: 'admin.joined', target: admin.email })
      return { role: 'platform_admin', name: pending.name, email: admin.email, recoveryCodes }
    }

    // Everything or nothing: the invitation is marked used only if the account really is created.
    const { invitation, pool, tenantRef } = found!
    const connection = await pool.connect()
    let userId: string
    try {
      await connection.query('BEGIN')
      const used = await connection.query('UPDATE invitations SET accepted_at = now() WHERE id = $1 AND accepted_at IS NULL', [invitation.id])
      if (used.rowCount !== 1) throw new Error('already_used')
      const account = [invitation.email.toLowerCase(), pending.name, pending.passwordHash, pending.secret, step]
      // Someone who was removed and is invited again gets their old account back, so their history stays theirs.
      const former = await connection.query<{ id: string }>(
        `UPDATE users u SET name = $2, password_hash = $3, totp_secret = $4, totp_last_step = $5, status = 'active', verified_at = now()
           FROM tenant_memberships m
          WHERE m.user_id = u.id AND m.status = 'removed' AND lower(u.email) = $1 RETURNING u.id`,
        account,
      )
      if (former.rows[0]) {
        userId = former.rows[0].id
        await connection.query("UPDATE tenant_memberships SET status = 'active', tenant_role = $2, joined_at = now() WHERE user_id = $1", [userId, invitation.role])
      } else {
        const user = await connection.query<{ id: string }>(
          `INSERT INTO users (email, name, password_hash, totp_secret, totp_last_step, verified_at)
           VALUES ($1, $2, $3, $4, $5, now()) RETURNING id`,
          account,
        )
        userId = user.rows[0]!.id
        await connection.query('INSERT INTO tenant_memberships (tenant_id, user_id, tenant_role) VALUES ($1, $2, $3)', [
          invitation.tenant_id,
          userId,
          invitation.role,
        ])
      }
      // The boards chosen on the invitation.
      await connection.query(
        `INSERT INTO board_memberships (tenant_id, board_id, user_id, board_role)
         SELECT g.tenant_id, g.board_id, $2, g.board_role FROM invitation_board_grants g
           JOIN boards b ON b.id = g.board_id AND b.state <> 'deleted'
          WHERE g.invitation_id = $1 ON CONFLICT DO NOTHING`,
        [invitation.id, userId],
      )
      await connection.query(`INSERT INTO audit_log (actor_user_id, tenant_id, action, detail) VALUES ($1, $2, 'invitation.accepted', $3)`, [
        userId,
        invitation.tenant_id,
        JSON.stringify({ role: invitation.role }),
      ])
      await connection.query('COMMIT')
    } catch (error) {
      await connection.query('ROLLBACK')
      if ((error as Error).message === 'already_used' || (error as { code?: string }).code === '23505') return reply.code(404).send(EXPIRED)
      throw error
    } finally {
      connection.release()
    }

    // The sign-in email -> client lookup, and the workspace name the admin chose.
    await adminPool.query('INSERT INTO client_logins (tenant_id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [invitation.tenant_id, invitation.email.toLowerCase()])
    const byPlatform = (await pool.query('SELECT 1 FROM invitations WHERE id = $1 AND created_by IS NULL', [invitation.id])).rowCount
    if (invitation.role === 'ADMIN' && byPlatform) {
      await adminPool.query('UPDATE tenants SET workspace_name = $1, contact_name = $2 WHERE id = $3', [pending.workspaceName, pending.name, invitation.tenant_id])
      await adminPool.query(`INSERT INTO audit_log (tenant_id, action, detail) VALUES ($1, 'tenant.activated', $2)`, [invitation.tenant_id, JSON.stringify({ email: invitation.email })])
      const { slug } = (await adminPool.query<{ slug: string }>('SELECT slug FROM tenants WHERE id = $1', [invitation.tenant_id])).rows[0]!
      await notifyAdmins({ kind: 'activated', title: 'Client activated', body: `${pending.workspaceName} completed onboarding.`, workspaceId: slug })
    }

    await startTenantSession(reply, tenantRef, userId)
    return {
      role: roleOf(invitation.role),
      name: pending.name,
      email: invitation.email.toLowerCase(),
      tenantRef,
      tenantName: pending.workspaceName,
    }
  })
}
