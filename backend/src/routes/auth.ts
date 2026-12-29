import type { FastifyInstance, FastifyRequest } from 'fastify'
import { notifyAdmins } from '../adminNotify.js'
import { deviceName } from './account.js'
import { adminAudit } from '../adminAudit.js'
import { audit } from '../audit.js'
import { clearFailures, isLocked, recordFailure } from '../auth/attempts.js'
import { hashPassword, isAllowedPassword, verifyAgainstDummy, verifyPassword } from '../auth/password.js'
import { looksLikeRecoveryCode, newRecoveryCodes, saveRecoveryCodes, useRecoveryCode, type RecoveryTarget } from '../auth/recovery.js'
import { COOKIE_NAME, currentUser, endSession, roleOf, startAdminSession, startTenantSession, workspaceNameOf, type SessionUser } from '../auth/sessions.js'
import { makeTicket, readTicket } from '../auth/ticket.js'
import { groupKey, qrAsPath } from '../auth/qr.js'
import { seal, unseal } from '../auth/seal.js'
import { newSecret, otpauthUri, verifyTotp } from '../auth/totp.js'
import { adminPool, poolForTenantRef, tenantPool } from '../db/pools.js'
import type pg from 'pg'

const normalize = (email: string) => email.trim().toLowerCase()
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max

/**
 * The second step: a 6-digit authenticator code, or a recovery code (8 letters and digits).
 * An authenticator code works once: the update below only succeeds if no one used this step meanwhile.
 * A recovery code also works once.
 */
async function checkSecondStep(
  pool: pg.Pool,
  recovery: RecoveryTarget,
  table: 'platform_admins' | 'users',
  ownerId: string,
  secret: string,
  lastStep: string | null,
  code: string,
): Promise<boolean> {
  if (looksLikeRecoveryCode(code)) return useRecoveryCode(pool, recovery, ownerId, code)
  const step = verifyTotp(secret, code.replace(/\s/g, ''), lastStep === null ? null : Number(lastStep))
  if (step === null) return false
  // The table name is one of two fixed values, never from the request.
  const result = await pool.query(`UPDATE ${table} SET totp_last_step = $1 WHERE id = $2 AND (totp_last_step IS NULL OR totp_last_step < $1)`, [step, ownerId])
  return result.rowCount === 1
}

const LOCKED = { error: 'locked', message: 'Too many tries. Try again in 15 minutes.' }
const INVALID = { error: 'invalid', message: 'Wrong email, password or code.' }

/** A Platform Admin whose authenticator was reset: what travels, sealed, between the two setup calls. */
interface Setup {
  kind: 'mfa_setup'
  adminId: string
  email: string
  secret: string
}

/** The signed-in person's own account, in the database that holds it. */
async function accountOf(user: SessionUser) {
  if (user.adminId) {
    const row = (
      await adminPool.query<{ password_hash: string; totp_secret: string | null; totp_last_step: string | null; changed_at: Date }>(
        `SELECT a.password_hash, a.totp_secret, a.totp_last_step,
                coalesce((SELECT max(l.at) FROM audit_log l WHERE l.admin_id = a.id AND l.action = 'admin.password_changed'), a.created_at) AS changed_at
           FROM platform_admins a WHERE a.id = $1`,
        [user.adminId],
      )
    ).rows[0]
    return row ? { ...row, id: user.adminId, pool: adminPool, table: 'platform_admins' as const, recovery: 'admin' as const } : null
  }
  const pool = user.tenantRef ? await poolForTenantRef(user.tenantRef, true) : null
  if (!pool || !user.userId) return null
  const row = (
    await pool.query<{ password_hash: string; totp_secret: string | null; totp_last_step: string | null; changed_at: Date; tenant_id: string }>(
      `SELECT u.password_hash, u.totp_secret, u.totp_last_step, m.tenant_id,
              coalesce((SELECT max(l.at) FROM audit_log l WHERE l.actor_user_id = u.id AND l.action = 'user.password_set'), u.created_at) AS changed_at
         FROM users u JOIN tenant_memberships m ON m.user_id = u.id
        WHERE u.id = $1`,
      [user.userId],
    )
  ).rows[0]
  return row ? { ...row, id: user.userId, pool, table: 'users' as const, recovery: 'user' as const } : null
}

/** Saves the new password and ends every session of that person (requirements 6.1). All or nothing. */
async function savePassword(pool: pg.Pool, table: 'platform_admins' | 'users', ownerId: string, passwordHash: string) {
  // Table and column names are fixed values, never from the request.
  const [sessions, owner] = table === 'platform_admins' ? ['admin_sessions', 'admin_id'] : ['sessions', 'user_id']
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`UPDATE ${table} SET password_hash = $1 WHERE id = $2`, [passwordHash, ownerId])
    await client.query(`DELETE FROM ${sessions} WHERE ${owner} = $1`, [ownerId])
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

/**
 * One sign-in for everyone. The email decides who the person is:
 *   1. in platform_admins            -> Platform Admin
 *   2. in client_logins (admin DB)   -> that client's database -> tenant_memberships.tenant_role
 *                                       ADMIN = Tenant Admin, MEMBER = Tenant User
 * Step 1 checks email + password and returns a ticket. Step 2 sends the ticket with the authenticator code.
 */
/** Login alert: a sign-in from a browser or address this admin has not used. Call before it is logged. */
async function alertNewDevice(request: FastifyRequest, adminId: string) {
  const { rows } = await adminPool.query<{ seen: boolean | null }>(
    `SELECT bool_or(detail->>'ip' = $2 AND detail->>'userAgent' = $3) AS seen FROM audit_log WHERE admin_id = $1 AND action = 'admin.signed_in'`,
    [adminId, request.ip, request.headers['user-agent'] ?? ''],
  )
  // null: the first sign-in ever.
  if (rows[0]?.seen !== false) return
  const body = `Your account signed in with ${deviceName(request.headers['user-agent'] ?? '')} from ${request.ip}.`
  await notifyAdmins({ kind: 'security', event: 'Login Alerts', title: 'New sign-in', body, only: adminId })
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/api/auth/login', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>
    if (!isText(body.email, 254) || !isText(body.password, 256)) return reply.code(400).send({ error: 'invalid_request' })
    const email = normalize(body.email)
    const { password } = body

    if (isLocked(email)) return reply.code(429).send(LOCKED)

    const admin = (
      await adminPool.query<{ id: string; password_hash: string; status: string; totp_secret: string | null }>(
        'SELECT id, password_hash, status, totp_secret FROM platform_admins WHERE email = $1',
        [email],
      )
    ).rows[0]

    if (admin) {
      if ((await verifyPassword(password, admin.password_hash)) && admin.status === 'active') {
        // No authenticator: it was reset by another admin, so it is set up again now.
        return { step: admin.totp_secret ? 'code' : 'setup', ticket: makeTicket({ k: 'admin', email, adminId: admin.id }) }
      }
    } else {
      // Not a Platform Admin: find the client database(s) this email belongs to.
      const { rows: clients } = await adminPool.query<{ public_ref: string; db_name: string }>(
        `SELECT t.public_ref, t.db_name
           FROM client_logins l JOIN tenants t ON t.id = l.tenant_id
          WHERE l.email = $1 AND t.db_ready AND t.suspended_at IS NULL
          ORDER BY t.public_ref`,
        [email],
      )
      let checked = false
      for (const client of clients) {
        const { rows } = await tenantPool(client.db_name).query<{ id: string; password_hash: string }>(
          `SELECT u.id, u.password_hash
             FROM users u JOIN tenant_memberships m ON m.user_id = u.id
            WHERE lower(u.email) = $1 AND u.status = 'active' AND m.status = 'active'`,
          [email],
        )
        const user = rows[0]
        if (!user) continue
        checked = true
        if (await verifyPassword(password, user.password_hash)) {
          // If the same email is in several clients with the same password, the lowest client number is used.
          return { step: 'code', ticket: makeTicket({ k: 'tenant', email, tenantRef: Number(client.public_ref), userId: user.id }) }
        }
      }
      if (!checked) await verifyAgainstDummy(password) // an unknown email takes as long as a wrong password
    }

    return reply.code(recordFailure(email) ? 429 : 401).send(isLocked(email) ? LOCKED : INVALID)
  })

  app.post('/api/auth/verify-code', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>
    const ticket = readTicket(body.ticket)
    if (!ticket || !isText(body.code, 20)) return reply.code(400).send({ error: 'invalid_request' })
    if (isLocked(ticket.email)) return reply.code(429).send(LOCKED)

    const fail = () => reply.code(recordFailure(ticket.email) ? 429 : 401).send(isLocked(ticket.email) ? LOCKED : INVALID)
    const code = body.code.trim()

    if (ticket.k === 'admin') {
      const admin = (
        await adminPool.query<{ name: string; email: string; totp_secret: string | null; totp_last_step: string | null }>(
          `SELECT name, email, totp_secret, totp_last_step FROM platform_admins WHERE id = $1 AND status = 'active'`,
          [ticket.adminId],
        )
      ).rows[0]
      if (!admin?.totp_secret) return reply.code(409).send({ error: 'authenticator_not_set' })

      const ok = await checkSecondStep(adminPool, 'admin', 'platform_admins', ticket.adminId, admin.totp_secret, admin.totp_last_step, code)
      if (!ok) return fail()

      clearFailures(ticket.email)
      await startAdminSession(reply, ticket.adminId)
      await alertNewDevice(request, ticket.adminId)
      await adminAudit(request, {
        adminId: ticket.adminId,
        action: 'admin.signed_in',
        change: looksLikeRecoveryCode(code) ? 'Password and recovery code' : 'Password and authenticator code',
      })
      return { role: 'platform_admin', name: admin.name, email: admin.email }
    }

    // A client person: the same checks, in that client's own database.
    const pool = await poolForTenantRef(ticket.tenantRef, true)
    if (!pool) return fail()
    const user = (
      await pool.query<{ name: string; email: string; totp_secret: string | null; totp_last_step: string | null; tenant_role: string; tenant_id: string }>(
        `SELECT u.name, u.email, u.totp_secret, u.totp_last_step, m.tenant_role, m.tenant_id
           FROM users u JOIN tenant_memberships m ON m.user_id = u.id
          WHERE u.id = $1 AND u.status = 'active' AND m.status = 'active'`,
        [ticket.userId],
      )
    ).rows[0]
    if (!user) return fail()
    if (!user.totp_secret) return reply.code(409).send({ error: 'authenticator_not_set' })

    const ok = await checkSecondStep(pool, 'user', 'users', ticket.userId, user.totp_secret, user.totp_last_step, code)
    if (!ok) return fail()

    clearFailures(ticket.email)
    await startTenantSession(reply, ticket.tenantRef, ticket.userId)
    await audit(pool, request, {
      userId: ticket.userId,
      tenantId: user.tenant_id,
      action: 'user.signed_in',
      // So the log shows that both steps were passed.
      change: looksLikeRecoveryCode(code) ? 'Password and recovery code' : 'Password and authenticator code',
    })
    return { role: roleOf(user.tenant_role), name: user.name, email: user.email, tenantRef: ticket.tenantRef, tenantName: await workspaceNameOf(ticket.tenantRef) }
  })

  /** The QR code and key for an admin who has to set up the authenticator again. */
  app.post('/api/auth/setup/start', async (request, reply) => {
    const ticket = readTicket((request.body as { ticket?: unknown } | undefined)?.ticket)
    if (!ticket || ticket.k !== 'admin') return reply.code(400).send({ error: 'invalid_request' })
    const waiting = await adminPool.query(`SELECT 1 FROM platform_admins WHERE id = $1 AND status = 'active' AND totp_secret IS NULL`, [ticket.adminId])
    if (!waiting.rowCount) return reply.code(400).send({ error: 'invalid_request' })
    const secret = newSecret()
    const setup: Setup = { kind: 'mfa_setup', adminId: ticket.adminId, email: ticket.email, secret }
    return { setup: seal(setup, 15), setupKey: groupKey(secret), ...qrAsPath(otpauthUri(ticket.email, secret, 'Internal Tracker')) }
  })

  /** The first code from the new authenticator: saves it, gives new recovery codes and signs in. */
  app.post('/api/auth/setup/complete', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>
    const setup = unseal<Setup>(body.setup)
    if (setup?.kind !== 'mfa_setup' || !isText(body.code, 20)) return reply.code(400).send({ error: 'invalid_request' })
    if (isLocked(setup.email)) return reply.code(429).send(LOCKED)
    const step = verifyTotp(setup.secret, body.code.replace(/\s/g, ''), null)
    if (step === null) return reply.code(recordFailure(setup.email) ? 429 : 401).send(isLocked(setup.email) ? LOCKED : INVALID)

    const admin = (
      await adminPool.query<{ name: string; email: string }>(
        `UPDATE platform_admins SET totp_secret = $1, totp_last_step = $2, mfa_since = now()
          WHERE id = $3 AND status = 'active' AND totp_secret IS NULL RETURNING name, email`,
        [setup.secret, step, setup.adminId],
      )
    ).rows[0]
    if (!admin) return reply.code(400).send({ error: 'invalid_request' })

    clearFailures(setup.email)
    const recoveryCodes = newRecoveryCodes()
    await saveRecoveryCodes(adminPool, 'admin', setup.adminId, recoveryCodes)
    await startAdminSession(reply, setup.adminId)
    await adminAudit(request, { adminId: setup.adminId, action: 'admin.mfa_enrolled' })
    await adminAudit(request, { adminId: setup.adminId, action: 'admin.signed_in', change: 'Password and authenticator code' })
    return { role: 'platform_admin', name: admin.name, email: admin.email, recoveryCodes }
  })

  // Who is signed in? The front end calls this on every page load to know the role and where to send the person.
  app.get('/api/auth/me', async (request, reply) => {
    const user = await currentUser(request)
    return user ?? reply.code(401).send({ error: 'not_signed_in' })
  })

  /** When the signed-in person's password was last set: the last change, else the day the account was made. */
  app.get('/api/auth/password', async (request, reply) => {
    const user = await currentUser(request)
    const account = user && (await accountOf(user))
    if (!account) return reply.code(401).send({ error: 'not_signed_in' })
    return { changedAt: account.changed_at.toISOString() }
  })

  /**
   * Change password: needs the current password and an authenticator code (requirements 4.2). Wrong tries count
   * towards the same lock as sign-in. Every session ends, this one too, so the person signs in again.
   */
  app.post('/api/auth/password', async (request, reply) => {
    const user = await currentUser(request)
    const account = user && (await accountOf(user))
    if (!user || !account) return reply.code(401).send({ error: 'not_signed_in' })

    const body = (request.body ?? {}) as Record<string, unknown>
    const { currentPassword, newPassword, code } = body
    if (!isText(currentPassword, 256) || !isText(newPassword, 256) || !isText(code, 20)) return reply.code(400).send({ error: 'invalid_request' })

    const email = normalize(user.email)
    if (isLocked(email)) return reply.code(429).send(LOCKED)
    // 400, not 401: the person is still signed in.
    const fail = (error: 'invalid_password' | 'invalid_code') =>
      recordFailure(email) ? reply.code(429).send(LOCKED) : reply.code(400).send({ error })

    if (!(await verifyPassword(currentPassword, account.password_hash))) return fail('invalid_password')
    // Before the code, which works only once.
    if (!isAllowedPassword(newPassword, currentPassword, email)) return reply.code(400).send({ error: 'weak_password' })
    if (!account.totp_secret) return reply.code(409).send({ error: 'authenticator_not_set' })
    const ok = await checkSecondStep(account.pool, account.recovery, account.table, account.id, account.totp_secret, account.totp_last_step, code.trim())
    if (!ok) return fail('invalid_code')

    clearFailures(email)
    await savePassword(account.pool, account.table, account.id, await hashPassword(newPassword))
    if ('tenant_id' in account) await audit(account.pool, request, { userId: account.id, tenantId: account.tenant_id, action: 'user.password_set' })
    else await adminAudit(request, { adminId: account.id, action: 'admin.password_changed' })

    reply.clearCookie(COOKIE_NAME, { path: '/' })
    return { ok: true }
  })

  app.post('/api/auth/logout', async (request, reply) => {
    const user = await currentUser(request)
    if (user?.adminId) await adminAudit(request, { adminId: user.adminId, action: 'admin.signed_out' })
    if (user?.tenantRef && user.userId) {
      const pool = await poolForTenantRef(user.tenantRef, true)
      const tenant = pool && (await pool.query<{ id: string }>('SELECT id FROM tenants')).rows[0]
      if (pool && tenant) await audit(pool, request, { userId: user.userId, tenantId: tenant.id, action: 'user.signed_out' })
    }
    await endSession(request, reply)
    return { ok: true }
  })
}
