// The signed-in person's security (authenticator, recovery codes, sessions) and "Forgot password" for everyone.
import { createHash, randomBytes } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type pg from 'pg'
import { adminAudit } from '../adminAudit.js'
import { notifyAdmins } from '../adminNotify.js'
import { audit } from '../audit.js'
import { clearFailures, isLocked, recordFailure } from '../auth/attempts.js'
import { createRateLimit } from '../auth/rateLimit.js'
import { hashPassword, isAllowedPassword, verifyPassword } from '../auth/password.js'
import { groupKey, qrAsPath } from '../auth/qr.js'
import { newRecoveryCodes, saveRecoveryCodes } from '../auth/recovery.js'
import { seal, unseal } from '../auth/seal.js'
import { COOKIE_NAME, currentUser } from '../auth/sessions.js'
import { newSecret, otpauthUri, verifyTotp } from '../auth/totp.js'
import { config } from '../config.js'
import { adminPool, poolForTenantRef, tenantPool } from '../db/pools.js'
import { sendPasswordChangedEmail, sendPasswordResetEmail } from '../mail.js'

const RESET_MINUTES = 30
const LOCKED = { error: 'locked', message: 'Too many tries. Try again in 15 minutes.' }
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max

interface Account {
  id: string
  pool: pg.Pool
  isAdmin: boolean
  email: string
  name: string
  totp_secret: string | null
  totp_last_step: string | null
  password_hash: string | null
  /** Only for a client person. */
  tenantId?: string
}

/** The same columns of an admin or a client person. */
async function loadAccount(pool: pg.Pool, isAdmin: boolean, id: string): Promise<Account | null> {
  const sql = isAdmin
    ? `SELECT email, name, totp_secret, totp_last_step, password_hash, NULL AS "tenantId" FROM platform_admins WHERE id = $1 AND status = 'active'`
    : `SELECT u.email, u.name, u.totp_secret, u.totp_last_step, u.password_hash, m.tenant_id AS "tenantId"
         FROM users u JOIN tenant_memberships m ON m.user_id = u.id WHERE u.id = $1 AND u.status = 'active' AND m.status = 'active'`
  const row = (await pool.query<Omit<Account, 'id' | 'pool' | 'isAdmin'>>(sql, [id])).rows[0]
  return row ? { ...row, id, pool, isAdmin } : null
}

async function signedIn(request: FastifyRequest, reply: FastifyReply): Promise<Account | null> {
  const user = await currentUser(request)
  const pool = user?.adminId ? adminPool : user?.tenantRef ? await poolForTenantRef(user.tenantRef, true) : null
  const account = pool && user ? await loadAccount(pool, Boolean(user.adminId), (user.adminId ?? user.userId)!) : null
  if (!account) reply.code(401).send({ error: 'not_signed_in' })
  return account
}

/** An authenticator code that works once. */
async function useCode(account: Account, code: unknown): Promise<boolean> {
  if (!account.totp_secret || !isText(code, 20)) return false
  const step = verifyTotp(account.totp_secret, code.replace(/\s/g, ''), account.totp_last_step === null ? null : Number(account.totp_last_step))
  if (step === null) return false
  const table = account.isAdmin ? 'platform_admins' : 'users'
  const result = await account.pool.query(`UPDATE ${table} SET totp_last_step = $1 WHERE id = $2 AND (totp_last_step IS NULL OR totp_last_step < $1)`, [step, account.id])
  return result.rowCount === 1
}

/** 400, not 401: the person is still signed in. Wrong tries count towards the sign-in lock. */
function wrongCode(account: Account, reply: FastifyReply) {
  const email = account.email.toLowerCase()
  return recordFailure(email) ? reply.code(429).send(LOCKED) : reply.code(400).send({ error: 'invalid_code' })
}

const logOwn = (request: FastifyRequest, account: Account, adminAction: string, userAction: string) =>
  account.isAdmin
    ? adminAudit(request, { adminId: account.id, action: adminAction })
    : audit(account.pool, request, { userId: account.id, tenantId: account.tenantId!, action: userAction })

const sessionsOf = (account: Account) => (account.isAdmin ? (['admin_sessions', 'admin_id'] as const) : (['sessions', 'user_id'] as const))

const currentHash = (request: FastifyRequest) => hash((request.cookies[COOKIE_NAME] ?? '').split('.').at(-1) ?? '')

/** "Chrome on Windows". */
export function deviceName(agent: string) {
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : 'Browser'
  const system = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS' : /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'macOS' : /Linux/.test(agent) ? 'Linux' : ''
  return system ? `${browser} on ${system}` : browser
}

interface NewDevice {
  kind: 'new_device'
  id: string
  secret: string
}

/** The account a "forgot password" link belongs to: "a.<token>" or "<client number>.<token>". */
async function findReset(token: unknown) {
  if (!isText(token, 200)) return null
  if (token.startsWith('a.')) {
    const row = (
      await adminPool.query<{ admin_id: string }>('SELECT admin_id FROM admin_password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()', [hash(token)])
    ).rows[0]
    return row ? loadAccount(adminPool, true, row.admin_id) : null
  }
  const tenantRef = Number(/^(\d{1,15})\./.exec(token)?.[1])
  const pool = Number.isInteger(tenantRef) ? await poolForTenantRef(tenantRef, true) : null
  if (!pool) return null
  const row = (await pool.query<{ user_id: string }>('SELECT user_id FROM password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()', [hash(token)])).rows[0]
  return row ? loadAccount(pool, false, row.user_id) : null
}

/** Makes a link and emails it, if the address has an account. Old links stop working. */
async function sendReset(email: string) {
  const link = (token: string) => `${config.appUrl}/reset/${token}`
  const admin = (await adminPool.query<{ id: string; name: string }>(`SELECT id, name FROM platform_admins WHERE lower(email) = $1 AND status = 'active'`, [email])).rows[0]
  if (admin) {
    const token = `a.${randomBytes(32).toString('base64url')}`
    await adminPool.query('DELETE FROM admin_password_resets WHERE admin_id = $1', [admin.id])
    await adminPool.query(`INSERT INTO admin_password_resets (token_hash, admin_id, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))`, [hash(token), admin.id, RESET_MINUTES])
    return sendPasswordResetEmail({ to: email, name: admin.name, link: link(token), minutes: RESET_MINUTES })
  }
  const { rows } = await adminPool.query<{ public_ref: string; db_name: string }>(
    `SELECT t.public_ref, t.db_name FROM client_logins l JOIN tenants t ON t.id = l.tenant_id
      WHERE l.email = $1 AND t.db_ready AND t.suspended_at IS NULL ORDER BY t.public_ref`,
    [email],
  )
  for (const client of rows) {
    const pool = tenantPool(client.db_name)
    const user = (await pool.query<{ id: string; name: string }>(`SELECT id, name FROM users WHERE lower(email) = $1 AND status = 'active'`, [email])).rows[0]
    if (!user) continue
    const token = `${client.public_ref}.${randomBytes(32).toString('base64url')}`
    await pool.query('DELETE FROM password_resets WHERE user_id = $1', [user.id])
    await pool.query(`INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))`, [user.id, hash(token), RESET_MINUTES])
    return sendPasswordResetEmail({ to: email, name: user.name, link: link(token), minutes: RESET_MINUTES })
  }
}

/** One address gets at most 3 reset emails in 15 minutes, however many are asked for. */
const mayMail = createRateLimit(3)

export async function accountRoutes(app: FastifyInstance) {
  // ---------------------------------------------------------------- forgot password
  /** Always the same answer, so nobody can find out which addresses have an account. */
  app.post('/api/auth/forgot', async (request, reply) => {
    const { email } = (request.body ?? {}) as { email?: unknown }
    if (!isText(email, 254)) return reply.code(400).send({ error: 'invalid_request' })
    const address = email.trim().toLowerCase()
    // The answer stays the same, so this does not show which addresses exist either.
    if (mayMail(address)) void sendReset(address).catch((error: unknown) => request.log.error(error))
    return { ok: true }
  })

  app.get('/api/auth/reset/:token', async (request, reply) => {
    const account = await findReset((request.params as { token: string }).token)
    return account ? { email: account.email } : reply.code(404).send({ error: 'invalid_link' })
  })

  /** The new password and an authenticator code. Every session ends. */
  app.post('/api/auth/reset/:token', async (request, reply) => {
    const { token } = request.params as { token: string }
    const account = await findReset(token)
    if (!account) return reply.code(404).send({ error: 'invalid_link' })
    const { newPassword, code } = (request.body ?? {}) as Record<string, unknown>
    const email = account.email.toLowerCase()
    if (isLocked(email)) return reply.code(429).send(LOCKED)
    if (!isText(newPassword, 256) || !isAllowedPassword(newPassword, '', email) || (account.password_hash && (await verifyPassword(newPassword, account.password_hash)))) return reply.code(400).send({ error: 'weak_password' })
    if (!(await useCode(account, code))) return wrongCode(account, reply)

    const [sessions, owner] = sessionsOf(account)
    const resets = account.isAdmin ? 'admin_password_resets' : 'password_resets'
    const used = await account.pool.query(`UPDATE ${resets} SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL`, [hash(token)])
    if (!used.rowCount) return reply.code(404).send({ error: 'invalid_link' })
    await account.pool.query(`UPDATE ${account.isAdmin ? 'platform_admins' : 'users'} SET password_hash = $1 WHERE id = $2`, [await hashPassword(newPassword), account.id])
    await account.pool.query(`DELETE FROM ${sessions} WHERE ${owner} = $1`, [account.id])
    clearFailures(email)
    await logOwn(request, account, 'admin.password_changed', 'user.password_set')
    void sendPasswordChangedEmail({ to: account.email, name: account.name })
    return { ok: true }
  })

  // ---------------------------------------------------------------- replace the authenticator
  app.post('/api/auth/device/start', async (request, reply) => {
    const account = await signedIn(request, reply)
    if (!account) return
    if (isLocked(account.email.toLowerCase())) return reply.code(429).send(LOCKED)
    if (!(await useCode(account, (request.body as { code?: unknown } | undefined)?.code))) return wrongCode(account, reply)
    const secret = newSecret()
    const pending: NewDevice = { kind: 'new_device', id: account.id, secret }
    return { setup: seal(pending, 15), setupKey: groupKey(secret), ...qrAsPath(otpauthUri(account.email, secret, 'Internal Tracker')) }
  })

  app.post('/api/auth/device/complete', async (request, reply) => {
    const account = await signedIn(request, reply)
    if (!account) return
    const { setup, code } = (request.body ?? {}) as Record<string, unknown>
    const pending = unseal<NewDevice>(setup)
    if (pending?.kind !== 'new_device' || pending.id !== account.id || !isText(code, 20)) return reply.code(400).send({ error: 'invalid_request' })
    if (isLocked(account.email.toLowerCase())) return reply.code(429).send(LOCKED)
    const step = verifyTotp(pending.secret, code.replace(/\s/g, ''), null)
    if (step === null) return wrongCode(account, reply)
    const table = account.isAdmin ? 'platform_admins' : 'users'
    await account.pool.query(`UPDATE ${table} SET totp_secret = $1, totp_last_step = $2${account.isAdmin ? ', mfa_since = now()' : ''} WHERE id = $3`, [pending.secret, step, account.id])
    await logOwn(request, account, 'admin.mfa_enrolled', 'user.mfa_replaced')
    if (account.isAdmin) await notifyAdmins({ kind: 'security', title: 'Authenticator replaced', body: `${account.name} set up a new authenticator.`, only: account.id })
    return { ok: true }
  })

  /** New recovery codes (Platform Admins only). The old ones stop working. */
  app.post('/api/auth/recovery-codes', async (request, reply) => {
    const account = await signedIn(request, reply)
    if (!account) return
    if (!account.isAdmin) return reply.code(403).send({ error: 'forbidden' })
    if (isLocked(account.email.toLowerCase())) return reply.code(429).send(LOCKED)
    if (!(await useCode(account, (request.body as { code?: unknown } | undefined)?.code))) return wrongCode(account, reply)
    const codes = newRecoveryCodes()
    await saveRecoveryCodes(adminPool, 'admin', account.id, codes)
    await adminAudit(request, { adminId: account.id, action: 'admin.recovery_codes' })
    return { codes }
  })

  // ---------------------------------------------------------------- active sessions
  app.get('/api/auth/sessions', async (request, reply) => {
    const account = await signedIn(request, reply)
    if (!account) return
    const [table, owner] = sessionsOf(account)
    const { rows } = await account.pool.query<{ token_hash: string; user_agent: string; created_at: Date }>(
      `SELECT token_hash, user_agent, created_at FROM ${table} WHERE ${owner} = $1 AND expires_at > now() ORDER BY created_at DESC`,
      [account.id],
    )
    const current = currentHash(request)
    return rows.map((row) => ({
      // Part of the stored hash: enough to name a session, useless for signing in.
      id: row.token_hash.slice(0, 16),
      name: deviceName(row.user_agent),
      isPhone: /Android|iPhone/.test(row.user_agent),
      since: row.created_at,
      isCurrent: row.token_hash === current,
    }))
  })

  /** Signs out the named sessions, or every other one. Never this one. */
  app.post('/api/auth/sessions/sign-out', async (request, reply) => {
    const account = await signedIn(request, reply)
    if (!account) return
    const { ids } = (request.body ?? {}) as { ids?: unknown }
    const wanted = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : null
    const [table, owner] = sessionsOf(account)
    await account.pool.query(
      `DELETE FROM ${table} WHERE ${owner} = $1 AND token_hash <> $2 AND ($3::text[] IS NULL OR left(token_hash, 16) = ANY($3))`,
      [account.id, currentHash(request), wanted],
    )
    await logOwn(request, account, 'admin.sessions_revoked', 'user.sessions_revoked')
    return { ok: true }
  })
}
