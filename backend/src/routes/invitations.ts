import type { FastifyInstance } from 'fastify'
import QRCode from 'qrcode'
import type pg from 'pg'
import { clearFailures, isLocked, recordFailure } from '../auth/attempts.js'
import { hashPassword, MIN_PASSWORD_LENGTH } from '../auth/password.js'
import { seal, unseal } from '../auth/seal.js'
import { roleOf, startTenantSession } from '../auth/sessions.js'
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

/** The QR code as one SVG path, so the front end draws it in its own colours. */
async function qrAsPath(text: string): Promise<{ qrPath: string; qrSize: number }> {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let y = 0; y < modules.size; y++) {
    let x = 0
    while (x < modules.size) {
      if (!modules.get(y, x)) {
        x++
        continue
      }
      const start = x
      while (x < modules.size && modules.get(y, x)) x++
      path += `M${start} ${y}h${x - start}v1h-${x - start}z`
    }
  }
  return { qrPath: path, qrSize: modules.size }
}

const groupKey = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret

interface Pending {
  token: string
  name: string
  workspaceName: string
  passwordHash: string
  secret: string
}

const EXPIRED = { error: 'invalid_link', message: 'This invitation link is not valid any more.' }

/**
 * Accepting an invitation, in three calls that follow the onboarding screens:
 *   GET  /api/invitations/:token           is the link still good? (shows the workspace and email)
 *   POST /api/invitations/:token/start     name + password -> the authenticator QR code and key
 *   POST /api/invitations/:token/complete  the 6-digit code -> account created and signed in
 * Between start and complete nothing is stored: the choices travel in a sealed ticket.
 */
export async function invitationRoutes(app: FastifyInstance) {
  app.get('/api/invitations/:token', async (request, reply) => {
    const found = await findInvitation((request.params as { token: string }).token)
    if (!found) return reply.code(404).send(EXPIRED)
    return {
      workspaceName: found.workspaceName,
      name: found.invitation.name,
      email: found.invitation.email,
      role: found.invitation.role,
      hoursLeft: Math.max(1, Math.ceil((found.invitation.expires_at.getTime() - Date.now()) / 3_600_000)),
    }
  })

  app.post('/api/invitations/:token/start', async (request, reply) => {
    const token = (request.params as { token: string }).token
    const found = await findInvitation(token)
    if (!found) return reply.code(404).send(EXPIRED)

    const body = (request.body ?? {}) as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : ''
    const workspaceName = typeof body.workspaceName === 'string' ? body.workspaceName.trim() : found.workspaceName
    const password = typeof body.password === 'string' ? body.password : ''
    if (
      !name ||
      workspaceName.length < 2 ||
      workspaceName.length > 60 ||
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > 256 ||
      password.toLowerCase().includes(found.invitation.email.toLowerCase())
    ) {
      return reply.code(400).send({ error: 'invalid_request' })
    }

    const secret = newSecret()
    const pending: Pending = { token, name, workspaceName, passwordHash: await hashPassword(password), secret }
    return {
      ticket: seal(pending, 30),
      setupKey: groupKey(secret),
      ...(await qrAsPath(otpauthUri(found.invitation.email, secret, 'Internal Tracker'))),
    }
  })

  app.post('/api/invitations/:token/complete', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>
    const pending = unseal<Pending>(body.ticket)
    const token = (request.params as { token: string }).token
    if (!pending || pending.token !== token || typeof body.code !== 'string') return reply.code(400).send({ error: 'invalid_request' })

    const found = await findInvitation(token)
    if (!found) return reply.code(404).send(EXPIRED)

    const key = `invite:${hashToken(token)}`
    if (isLocked(key)) return reply.code(429).send({ error: 'locked', message: 'Too many tries. Try again in 15 minutes.' })
    const step = verifyTotp(pending.secret, body.code.replace(/\s/g, ''), null)
    if (step === null) {
      return reply.code(recordFailure(key) ? 429 : 401).send(isLocked(key) ? { error: 'locked' } : { error: 'invalid' })
    }
    clearFailures(key)

    // Everything or nothing: the invitation is marked used only if the account really is created.
    const { invitation, pool, tenantRef } = found
    const connection = await pool.connect()
    let userId: string
    try {
      await connection.query('BEGIN')
      const used = await connection.query('UPDATE invitations SET accepted_at = now() WHERE id = $1 AND accepted_at IS NULL', [invitation.id])
      if (used.rowCount !== 1) throw new Error('already_used')
      const user = await connection.query<{ id: string }>(
        `INSERT INTO users (email, name, password_hash, totp_secret, totp_last_step, verified_at)
         VALUES ($1, $2, $3, $4, $5, now()) RETURNING id`,
        [invitation.email.toLowerCase(), pending.name, pending.passwordHash, pending.secret, step],
      )
      userId = user.rows[0]!.id
      await connection.query('INSERT INTO tenant_memberships (tenant_id, user_id, tenant_role) VALUES ($1, $2, $3)', [
        invitation.tenant_id,
        userId,
        invitation.role,
      ])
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
    if (invitation.role === 'ADMIN') {
      await adminPool.query('UPDATE tenants SET workspace_name = $1, contact_name = $2 WHERE id = $3', [pending.workspaceName, pending.name, invitation.tenant_id])
      await adminPool.query(`INSERT INTO audit_log (tenant_id, action, detail) VALUES ($1, 'tenant.activated', $2)`, [invitation.tenant_id, JSON.stringify({ email: invitation.email })])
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
