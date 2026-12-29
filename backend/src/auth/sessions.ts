import { createHash, randomBytes } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { config } from '../config.js'
import { adminPool, poolForTenantRef } from '../db/pools.js'

// The browser keeps a random token in a cookie it cannot read from scripts (httpOnly).
// The database keeps only a hash of it, so a leaked database cannot be used to sign in.
// Cookie value: "a.<token>" for a Platform Admin, "c.<client number>.<token>" for a client person.
export const COOKIE_NAME = 'sid'

export type Role = 'platform_admin' | 'tenant_admin' | 'tenant_user'

export interface SessionUser {
  role: Role
  name: string
  email: string
  /** Only for a Platform Admin. */
  adminId?: string
  /** Only for a client person. */
  userId?: string
  /** The client's number (the 1001 of /t/1001). Not present for a Platform Admin. */
  tenantRef?: number
  /** The client's name. Not present for a Platform Admin. */
  tenantName?: string
}

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

function setCookie(reply: FastifyReply, value: string, maxAgeSeconds: number) {
  reply.setCookie(COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    maxAge: maxAgeSeconds,
  })
}

export async function startAdminSession(reply: FastifyReply, adminId: string): Promise<void> {
  const token = randomBytes(32).toString('base64url')
  const seconds = config.sessionHours * 3600
  await adminPool.query(
    `INSERT INTO admin_sessions (token_hash, admin_id, expires_at, user_agent) VALUES ($1, $2, now() + make_interval(secs => $3), $4)`,
    [hash(token), adminId, seconds, reply.request.headers['user-agent'] ?? ''],
  )
  setCookie(reply, `a.${token}`, seconds)
}

export async function startTenantSession(reply: FastifyReply, tenantRef: number, userId: string): Promise<void> {
  const pool = await poolForTenantRef(tenantRef)
  if (!pool) throw new Error('Client database is not ready')
  const token = randomBytes(32).toString('base64url')
  const seconds = config.sessionHours * 3600
  await pool.query(`INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES ($1, $2, now() + make_interval(secs => $3), $4)`, [
    hash(token),
    userId,
    seconds,
    reply.request.headers['user-agent'] ?? '',
  ])
  setCookie(reply, `c.${tenantRef}.${token}`, seconds)
}

/** The name shown for a client: the workspace name its admin chose, else the client name. */
export async function workspaceNameOf(tenantRef: number): Promise<string> {
  const { rows } = await adminPool.query<{ name: string }>('SELECT coalesce(nullif(workspace_name, \'\'), name) AS name FROM tenants WHERE public_ref = $1', [tenantRef])
  return rows[0]?.name ?? ''
}

export const roleOf = (tenantRole: string): Role => (tenantRole === 'ADMIN' ? 'tenant_admin' : 'tenant_user')

export async function currentUser(request: FastifyRequest): Promise<SessionUser | null> {
  const cookie = request.cookies[COOKIE_NAME]
  if (!cookie) return null

  if (cookie.startsWith('a.')) {
    const { rows } = await adminPool.query<{ id: string; name: string; email: string }>(
      `SELECT a.id, a.name, a.email
         FROM admin_sessions s JOIN platform_admins a ON a.id = s.admin_id
        WHERE s.token_hash = $1 AND s.expires_at > now() AND a.status = 'active'`,
      [hash(cookie.slice(2))],
    )
    const row = rows[0]
    return row ? { role: 'platform_admin', name: row.name, email: row.email, adminId: row.id } : null
  }

  const match = /^c\.(\d{1,15})\.(.+)$/.exec(cookie)
  if (!match) return null
  const tenantRef = Number(match[1])
  // A suspended client's sessions stop working at once.
  const pool = await poolForTenantRef(tenantRef, true)
  if (!pool) return null
  const { rows } = await pool.query<{ id: string; name: string; email: string; tenant_role: string }>(
    `SELECT u.id, u.name, u.email, m.tenant_role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN tenant_memberships m ON m.user_id = u.id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.status = 'active' AND m.status = 'active'`,
    [hash(match[2]!)],
  )
  const row = rows[0]
  return row ? { role: roleOf(row.tenant_role), name: row.name, email: row.email, tenantRef, userId: row.id, tenantName: await workspaceNameOf(tenantRef) } : null
}

export async function endSession(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const cookie = request.cookies[COOKIE_NAME]
  if (cookie?.startsWith('a.')) {
    await adminPool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [hash(cookie.slice(2))])
  } else if (cookie) {
    const match = /^c\.(\d{1,15})\.(.+)$/.exec(cookie)
    const pool = match && (await poolForTenantRef(Number(match[1])))
    if (pool && match) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hash(match[2]!)])
  }
  reply.clearCookie(COOKIE_NAME, { path: '/' })
}
