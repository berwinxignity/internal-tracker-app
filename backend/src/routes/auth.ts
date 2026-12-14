import type { FastifyInstance } from 'fastify'
import { audit } from '../audit.js'
import { clearFailures, isLocked, recordFailure } from '../auth/attempts.js'
import { verifyAgainstDummy, verifyPassword } from '../auth/password.js'
import { looksLikeRecoveryCode, useRecoveryCode, type RecoveryTarget } from '../auth/recovery.js'
import { currentUser, endSession, roleOf, startAdminSession, startTenantSession, workspaceNameOf } from '../auth/sessions.js'
import { makeTicket, readTicket } from '../auth/ticket.js'
import { verifyTotp } from '../auth/totp.js'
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

/**
 * One sign-in for everyone. The email decides who the person is:
 *   1. in platform_admins            -> Platform Admin
 *   2. in client_logins (admin DB)   -> that client's database -> tenant_memberships.tenant_role
 *                                       ADMIN = Tenant Admin, MEMBER = Tenant User
 * Step 1 checks email + password and returns a ticket. Step 2 sends the ticket with the authenticator code.
 */
export async function authRoutes(app: FastifyInstance) {
  app.post('/api/auth/login', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>
    if (!isText(body.email, 254) || !isText(body.password, 256)) return reply.code(400).send({ error: 'invalid_request' })
    const email = normalize(body.email)
    const { password } = body

    if (isLocked(email)) return reply.code(429).send(LOCKED)

    const admin = (
      await adminPool.query<{ id: string; password_hash: string; status: string }>(
        'SELECT id, password_hash, status FROM platform_admins WHERE email = $1',
        [email],
      )
    ).rows[0]

    if (admin) {
      if ((await verifyPassword(password, admin.password_hash)) && admin.status === 'active') {
        return { step: 'code', ticket: makeTicket({ k: 'admin', email, adminId: admin.id }) }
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
      await adminPool.query(`INSERT INTO audit_log (admin_id, action) VALUES ($1, 'admin.signed_in')`, [ticket.adminId])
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
    await audit(pool, request, { userId: ticket.userId, tenantId: user.tenant_id, action: 'user.signed_in' })
    return { role: roleOf(user.tenant_role), name: user.name, email: user.email, tenantRef: ticket.tenantRef, tenantName: await workspaceNameOf(ticket.tenantRef) }
  })

  // Who is signed in? The front end calls this on every page load to know the role and where to send the person.
  app.get('/api/auth/me', async (request, reply) => {
    const user = await currentUser(request)
    return user ?? reply.code(401).send({ error: 'not_signed_in' })
  })

  app.post('/api/auth/logout', async (request, reply) => {
    const user = await currentUser(request)
    if (user?.tenantRef && user.userId) {
      const pool = await poolForTenantRef(user.tenantRef, true)
      const tenant = pool && (await pool.query<{ id: string }>('SELECT id FROM tenants')).rows[0]
      if (pool && tenant) await audit(pool, request, { userId: user.userId, tenantId: tenant.id, action: 'user.signed_out' })
    }
    await endSession(request, reply)
    return { ok: true }
  })
}
