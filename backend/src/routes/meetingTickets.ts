import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { audit } from '../audit.js'
import { decrypt, encrypt } from '../auth/seal.js'
import { poolForTenantRef } from '../db/pools.js'
import { isAiReady } from '../extract.js'
import { isNoteId } from '../granola.js'
import { queueMeeting, type Settings, wakeMeetingWorker } from '../meetingWorker.js'
import { isSignedBy } from '../webhookSignature.js'
import { asText, type Ctx, findCard, forbid, isUuid, notFound, requireTenant } from './workspace.js'

const PATH = '/api/workspace/meeting-tickets'

async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<Ctx | null> {
  const ctx = await requireTenant(request, reply)
  if (ctx && !ctx.isAdmin) {
    forbid(reply)
    return null
  }
  return ctx
}

const settingsOf = async (ctx: Ctx) =>
  (await ctx.pool.query<{ settings: Settings }>("SELECT settings FROM integrations WHERE tenant_id = $1 AND provider = 'granola'", [ctx.tenantId])).rows[0]
    ?.settings

export async function meetingTicketRoutes(app: FastifyInstance) {
  app.get(PATH, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const settings = await settingsOf(ctx)
    const { rows } = await ctx.pool.query(
      `SELECT m.note_id AS "noteId", m.title, m.status, m.error, m.summary, m.decisions, m.questions,
              coalesce((SELECT json_agg(json_build_object(
                          'id', s.id, 'title', s.title, 'description', s.description, 'type', s.type, 'priority', s.priority,
                          'due', to_char(s.due_date, 'YYYY-MM-DD'), 'ownerId', s.owner_id, 'ownerName', s.owner_name,
                          'boardId', s.board_id, 'existingCard', e.number, 'quotes', s.quotes, 'warnings', s.warnings,
                          'status', s.status, 'card', c.number, 'cardBoardId', c.board_id) ORDER BY s.position)
                        FROM ticket_suggestions s
                        LEFT JOIN cards e ON e.id = s.existing_card_id
                        LEFT JOIN cards c ON c.id = s.card_id
                       WHERE s.meeting_id = m.id), '[]') AS suggestions
         FROM granola_meetings m WHERE m.tenant_id = $1 ORDER BY m.created_at DESC LIMIT 20`,
      [ctx.tenantId],
    )
    const cardId = (number: unknown) => (typeof number === 'number' ? `${ctx.prefix}-${number}` : null)
    return {
      auto: settings?.auto === true,
      aiReady: await isAiReady(),
      since: settings?.since ?? null,
      lastCheckedAt: settings?.lastCheckedAt ?? null,
      lastError: settings?.lastError || null,
      hasWebhookSecret: Boolean(settings?.webhookSecret),
      webhookPath: `/api/webhooks/granola/${ctx.tenantRef}`,
      meetings: rows.map((meeting) => ({
        ...meeting,
        suggestions: (meeting.suggestions as Record<string, unknown>[]).map((item) => ({
          ...item,
          existingCard: cardId(item.existingCard),
          card: cardId(item.card),
        })),
      })),
    }
  })

  app.post(`${PATH}/settings`, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const settings = await settingsOf(ctx)
    if (!settings) return notFound(reply)
    // Switching it on without an AI would only fill the page with failed meetings.
    if (body.auto === true && !(await isAiReady())) return reply.code(409).send({ error: 'ai_not_set_up' })
    const changes: Partial<Settings> = {}
    if (typeof body.auto === 'boolean') {
      changes.auto = body.auto
      // Only meetings from now on: switching it on must not read (and pay for) the whole history.
      if (body.auto && !settings.auto) changes.since = new Date().toISOString()
    }
    if (typeof body.webhookSecret === 'string') {
      const secret = asText(body.webhookSecret, 200)
      changes.webhookSecret = secret ? encrypt(secret) : ''
    }
    await ctx.pool.query("UPDATE integrations SET settings = settings || $2::jsonb WHERE tenant_id = $1 AND provider = 'granola'", [
      ctx.tenantId,
      JSON.stringify(changes),
    ])
    if (changes.auto !== undefined) {
      await audit(ctx.pool, request, {
        userId: ctx.userId,
        tenantId: ctx.tenantId,
        action: changes.auto ? 'integration.automation_on' : 'integration.automation_off',
        target: 'Granola',
        change: changes.auto ? 'Automatic suggestions switched on' : 'Automatic suggestions switched off',
      })
    }
    wakeMeetingWorker()
    return { ok: true }
  })

  /** Reads one meeting now, or again. */
  app.post(`${PATH}/analyse`, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const noteId = asText((request.body as Record<string, unknown> | undefined)?.noteId, 40)
    if (!isNoteId(noteId) || !(await settingsOf(ctx))) return notFound(reply)
    if (!(await isAiReady())) return reply.code(409).send({ error: 'ai_not_set_up' })
    await queueMeeting(ctx.pool, ctx.tenantId, noteId)
    await ctx.pool.query(
      "UPDATE granola_meetings SET status = 'queued', attempts = 0, error = '' WHERE tenant_id = $1 AND note_id = $2 AND status <> 'processing'",
      [ctx.tenantId, noteId],
    )
    wakeMeetingWorker()
    return { ok: true }
  })

  /** Approved (the screen has made or updated the card) or rejected. */
  app.post(`${PATH}/suggestions/:id/decide`, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    const body = (request.body ?? {}) as Record<string, unknown>
    if (!isUuid(id) || (body.decision !== 'approved' && body.decision !== 'rejected')) return reply.code(400).send({ error: 'invalid_request' })
    let cardUuid: string | null = null
    if (body.decision === 'approved') {
      const card = await findCard(ctx, asText(body.cardId, 30), reply)
      if (!card) return
      cardUuid = card.id
    }
    const { rows } = await ctx.pool.query<{ title: string }>(
      `UPDATE ticket_suggestions SET status = $3, card_id = $4, decided_by = $5, decided_at = now()
        WHERE id = $1 AND tenant_id = $2 AND status = 'pending' RETURNING title`,
      [id, ctx.tenantId, body.decision, cardUuid, ctx.userId],
    )
    if (!rows[0]) return notFound(reply)
    await audit(ctx.pool, request, {
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      action: body.decision === 'approved' ? 'suggestion.approved' : 'suggestion.rejected',
      target: rows[0].title,
      change: body.decision === 'approved' ? 'Became a ticket' : 'Rejected',
    })
    return { ok: true }
  })
}

/** Where Granola calls us. No sign-in: the signature proves who it is. */
export async function granolaWebhookRoutes(app: FastifyInstance) {
  // The signature is made over the exact text, so it is not parsed before the check.
  app.removeContentTypeParser('application/json')
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_request, body, done) => done(null, body))

  app.post('/api/webhooks/granola/:tenantRef', { bodyLimit: 64 * 1024 }, async (request, reply) => {
    const tenantRef = Number((request.params as { tenantRef: string }).tenantRef)
    const pool = Number.isInteger(tenantRef) ? await poolForTenantRef(tenantRef, true) : null
    const row = (
      await pool?.query<{ tenantId: string; settings: Settings }>(
        `SELECT tenant_id AS "tenantId", settings FROM integrations WHERE provider = 'granola' AND status = 'connected'`,
      )
    )?.rows[0]
    const secret = row?.settings.webhookSecret && decrypt(row.settings.webhookSecret)
    const body = typeof request.body === 'string' ? request.body : ''
    const header = (name: string) => request.headers[name] as string | undefined
    const headers = { id: header('webhook-id'), timestamp: header('webhook-timestamp'), signature: header('webhook-signature') }
    if (!pool || !row || !secret || !isSignedBy(secret, headers, body)) return reply.code(401).send({ error: 'invalid_signature' })

    let event: { event_type?: unknown; note_id?: unknown }
    try {
      event = JSON.parse(body) as typeof event
    } catch {
      return reply.code(400).send({ error: 'invalid_request' })
    }
    // Answered at once; the meeting is read in the background. A meeting already known is not queued again.
    if (row.settings.auto && event.event_type === 'note.generated' && typeof event.note_id === 'string' && isNoteId(event.note_id)) {
      await queueMeeting(pool, row.tenantId, event.note_id)
      wakeMeetingWorker()
    }
    return { ok: true }
  })
}
