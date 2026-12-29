// The Platform Admin's own profile and notifications, and the platform settings.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { adminAudit } from '../adminAudit.js'
import { ADMIN_EVENTS, type AdminEvent } from '../adminNotify.js'
import { currentUser } from '../auth/sessions.js'
import { adminPool } from '../db/pools.js'
import { isPicture } from '../images.js'
import { asText } from './workspace.js'

const MAX_PICTURE_BYTES = 1024 * 1024
const RETENTION = new Set(['2', '3', '5', '7'])

async function adminOnly(request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  const user = await currentUser(request)
  if (user?.adminId) return user.adminId
  reply.code(user ? 403 : 401).send({ error: user ? 'forbidden' : 'not_signed_in' })
  return null
}

/** null removes the picture; undefined: not a picture we accept. An SVG logo is only ever shown as an image. */
function toPicture(value: unknown, allowSvg = false): string | null | undefined {
  if (value === null) return null
  const match = typeof value === 'string' ? /^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,([A-Za-z0-9+/=]+)$/.exec(value) : null
  if (!match) return undefined
  const bytes = Buffer.from(match[2]!, 'base64')
  if (bytes.length > MAX_PICTURE_BYTES) return undefined
  if (match[1] === 'image/svg+xml') return allowSvg && /<svg[\s>]/i.test(bytes.toString('utf8')) ? match[0] : undefined
  return isPicture(match[1]!, bytes) ? match[0] : undefined
}

const isZone = (value: string) => {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value })
    return true
  } catch {
    return false
  }
}

const SETTINGS = 'SELECT name, logo, time_zone AS "timeZone", audit_retention AS "auditRetention" FROM platform_settings'

export async function adminAccountRoutes(app: FastifyInstance) {
  /** Shown before anyone signs in: the platform's name, logo and time zone. */
  app.get('/api/platform', async () => (await adminPool.query(SETTINGS)).rows[0])

  app.patch('/api/admin/settings', { bodyLimit: 2 * 1024 * 1024 }, async (request, reply) => {
    const adminId = await adminOnly(request, reply)
    if (!adminId) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const name = asText(body.name, 60)
    const logo = toPicture(body.logo, true)
    const timeZone = asText(body.timeZone, 60)
    const retention = asText(body.auditRetention, 2)
    if (!name || logo === undefined || !isZone(timeZone) || !RETENTION.has(retention)) return reply.code(400).send({ error: 'invalid_request' })
    await adminPool.query('UPDATE platform_settings SET name = $1, logo = $2, time_zone = $3, audit_retention = $4', [name, logo, timeZone, retention])
    await adminAudit(request, { adminId, action: 'platform.settings_updated', target: name })
    return (await adminPool.query(SETTINGS)).rows[0]
  })

  app.get('/api/admin/profile', async (request, reply) => {
    const adminId = await adminOnly(request, reply)
    if (!adminId) return
    const { rows } = await adminPool.query(
      `SELECT name, photo, time_zone AS "timeZone", to_char(coalesce(mfa_since, created_at), 'YYYY-MM-DD') AS "mfaSince",
              (SELECT count(*)::int FROM admin_recovery_codes c WHERE c.admin_id = a.id AND c.used_at IS NULL) AS "unusedRecoveryCodes"
         FROM platform_admins a WHERE id = $1`,
      [adminId],
    )
    return rows[0]
  })

  app.patch('/api/admin/profile', { bodyLimit: 2 * 1024 * 1024 }, async (request, reply) => {
    const adminId = await adminOnly(request, reply)
    if (!adminId) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const name = asText(body.name, 100)
    const photo = toPicture(body.photo)
    const timeZone = asText(body.timeZone, 60)
    if (!name || photo === undefined || (timeZone && !isZone(timeZone))) return reply.code(400).send({ error: 'invalid_request' })
    await adminPool.query('UPDATE platform_admins SET name = $1, photo = $2, time_zone = $3 WHERE id = $4', [name, photo, timeZone, adminId])
    await adminAudit(request, { adminId, action: 'admin.profile_updated' })
    return { ok: true }
  })

  app.get('/api/admin/notifications', async (request, reply) => {
    const adminId = await adminOnly(request, reply)
    if (!adminId) return
    const [list, chosen] = await Promise.all([
      adminPool.query<{ id: string; kind: string; title: string; body: string; at: Date; link_text: string; workspace_id: string | null; unread: boolean }>(
        `SELECT id, kind, title, body, at, link_text, workspace_id, read_at IS NULL AS unread FROM admin_notifications
          WHERE admin_id = $1 AND in_app AND at > now() - interval '90 days' ORDER BY at DESC, id DESC LIMIT 200`,
        [adminId],
      ),
      adminPool.query<{ prefs: Record<string, { inApp: boolean; email: boolean }> }>('SELECT notification_prefs AS prefs FROM platform_admins WHERE id = $1', [adminId]),
    ])
    const prefs = chosen.rows[0]?.prefs ?? {}
    return {
      notifications: list.rows.map((row) => ({
        id: Number(row.id),
        kind: row.kind,
        title: row.title,
        body: row.body,
        time: row.at,
        linkText: row.link_text,
        ...(row.workspace_id && { workspaceId: row.workspace_id }),
        isUnread: row.unread,
      })),
      preferences: Object.entries(ADMIN_EVENTS).map(([label, rule]) => ({
        label,
        inApp: rule.locked || (prefs[label]?.inApp ?? true),
        email: rule.locked || (prefs[label]?.email ?? rule.email),
      })),
    }
  })

  /** No id: all of them. */
  app.post('/api/admin/notifications/read', async (request, reply) => {
    const adminId = await adminOnly(request, reply)
    if (!adminId) return
    const { id } = (request.body ?? {}) as { id?: unknown }
    await adminPool.query('UPDATE admin_notifications SET read_at = now() WHERE admin_id = $1 AND read_at IS NULL AND ($2::bigint IS NULL OR id = $2)', [
      adminId,
      Number.isInteger(id) ? id : null,
    ])
    return { ok: true }
  })

  app.patch('/api/admin/notifications/preferences', async (request, reply) => {
    const adminId = await adminOnly(request, reply)
    if (!adminId) return
    const { label, inApp, email } = (request.body ?? {}) as Record<string, unknown>
    if (typeof label !== 'string' || !Object.hasOwn(ADMIN_EVENTS, label) || ADMIN_EVENTS[label as AdminEvent].locked || typeof inApp !== 'boolean' || typeof email !== 'boolean') {
      return reply.code(400).send({ error: 'invalid_request' })
    }
    await adminPool.query('UPDATE platform_admins SET notification_prefs = notification_prefs || $1::jsonb WHERE id = $2', [JSON.stringify({ [label]: { inApp, email } }), adminId])
    return { ok: true }
  })
}
