import type { FastifyInstance } from 'fastify'
import { audit } from '../audit.js'
import { isPicture } from '../images.js'
import { asText, requireTenant } from './workspace.js'

/** The signed-in person's own name, picture and notification choices. */
const PATH = '/api/workspace/profile'
const MAX_PHOTO_BYTES = 1024 * 1024
/** The events on the Settings page. Nothing else can be stored. */
const EVENTS = new Set([
  'Card assigned to me',
  'Mentioned in a comment',
  'Card due soon (24 h)',
  'Card overdue',
  'High priority change',
  'Comment on my card',
  'Reply to my comment',
  'Board access granted/removed',
  'Board created/updated/archived',
  'Card reminder',
  'Leave set for me',
  'Cards handed over to me',
  'Cards given back to me',
])

/** null removes the picture; undefined: not a picture we accept. */
function toPhoto(value: unknown): string | null | undefined {
  if (value === null) return null
  const match = typeof value === 'string' ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(value) : null
  if (!match) return undefined
  const bytes = Buffer.from(match[2]!, 'base64')
  return bytes.length <= MAX_PHOTO_BYTES && isPicture(match[1]!, bytes) ? match[0] : undefined
}

export async function profileRoutes(app: FastifyInstance) {
  app.get(PATH, async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { rows } = await ctx.pool.query<{ email: string; photo: string | null; preferences: Record<string, { inApp: boolean; email: boolean }> }>(
      'SELECT email, photo, notification_prefs AS preferences FROM users WHERE id = $1',
      [ctx.userId],
    )
    return rows[0]
  })

  app.patch(PATH, { bodyLimit: 2 * 1024 * 1024 }, async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const name = body.name === undefined ? undefined : asText(body.name, 100)
    const photo = body.photo === undefined ? undefined : toPhoto(body.photo)
    const choice = body.preference as { label?: unknown; inApp?: unknown; email?: unknown } | undefined
    if (
      name === '' ||
      (body.photo !== undefined && photo === undefined) ||
      (choice !== undefined &&
        (typeof choice?.label !== 'string' || !EVENTS.has(choice.label) || typeof choice.inApp !== 'boolean' || typeof choice.email !== 'boolean'))
    ) {
      return reply.code(400).send({ error: 'invalid_request' })
    }

    if (name !== undefined) await ctx.pool.query('UPDATE users SET name = $1 WHERE id = $2', [name, ctx.userId])
    if (photo !== undefined) await ctx.pool.query('UPDATE users SET photo = $1 WHERE id = $2', [photo, ctx.userId])
    if (choice) {
      // Only this one row changes, so two quick switches cannot undo each other.
      await ctx.pool.query('UPDATE users SET notification_prefs = notification_prefs || $1::jsonb WHERE id = $2', [
        JSON.stringify({ [choice.label as string]: { inApp: choice.inApp, email: choice.email } }),
        ctx.userId,
      ])
    }
    if (name !== undefined || photo !== undefined) {
      await audit(ctx.pool, request, {
        userId: ctx.userId,
        tenantId: ctx.tenantId,
        action: 'account.profile_updated',
        target: 'Own account',
        change: 'Profile details changed',
      })
    }
    return { ok: true }
  })
}
