import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { audit } from '../audit.js'
import { decrypt, encrypt } from '../auth/seal.js'
import { checkKey, GranolaError, isNoteId, listNotes, readMeeting } from '../granola.js'
import { asText, type Ctx, findCard, forbid, notFound, requireTenant } from './workspace.js'

interface Connection {
  key: string | null
  keyEnding: string
  connectedBy: string
  connectedAt: Date
}

async function findConnection(ctx: Ctx): Promise<Connection | undefined> {
  const { rows } = await ctx.pool.query<Connection>(
    `SELECT i.access_token_enc AS key, i.settings->>'keyEnding' AS "keyEnding", u.name AS "connectedBy", i.connected_at AS "connectedAt"
       FROM integrations i JOIN users u ON u.id = i.connected_by
      WHERE i.tenant_id = $1 AND i.provider = 'granola' AND i.status = 'connected'`,
    [ctx.tenantId],
  )
  return rows[0]
}

/** Connections give access to the workspace's data, so they are for Workspace Admins only. */
async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<Ctx | null> {
  const ctx = await requireTenant(request, reply)
  if (ctx && !ctx.isAdmin) {
    forbid(reply)
    return null
  }
  return ctx
}

/** Not 401: the screen takes that as "your sign-in has ended". */
function problem(reply: FastifyReply, error: unknown) {
  if (!(error instanceof GranolaError)) throw error
  return reply.code(400).send({ error: error.problem })
}

const NOTE_ROUTE = '/api/workspace/integrations/granola'

export async function granolaRoutes(app: FastifyInstance) {
  app.get(NOTE_ROUTE, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const found = await findConnection(ctx)
    // The key itself never leaves the backend.
    return { connection: found ? { keyEnding: found.keyEnding, connectedBy: found.connectedBy, connectedAt: found.connectedAt } : null }
  })

  app.post(NOTE_ROUTE, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const apiKey = asText((request.body as Record<string, unknown> | undefined)?.apiKey, 500)
    // Only characters that can go into a request header.
    if (!/^[\x21-\x7e]{8,}$/.test(apiKey)) return reply.code(400).send({ error: 'invalid_key' })
    try {
      await checkKey(apiKey)
    } catch (error) {
      return problem(reply, error)
    }
    await ctx.pool.query(
      `INSERT INTO integrations (tenant_id, provider, status, access_token_enc, connected_by, connected_at, settings)
       VALUES ($1, 'granola', 'connected', $2, $3, now(), $4)
       ON CONFLICT (tenant_id, provider)
       DO UPDATE SET status = 'connected', access_token_enc = $2, connected_by = $3, connected_at = now(), settings = $4`,
      [ctx.tenantId, encrypt(apiKey), ctx.userId, JSON.stringify({ keyEnding: apiKey.slice(-4) })],
    )
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'integration.connected', target: 'Granola', change: 'Connected' })
    return { ok: true }
  })

  app.post(`${NOTE_ROUTE}/disconnect`, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    // Which notes already became cards is kept, so connecting again does not offer them twice.
    await ctx.pool.query(`DELETE FROM integrations WHERE tenant_id = $1 AND provider = 'granola'`, [ctx.tenantId])
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'integration.disconnected', target: 'Granola', change: 'Disconnected' })
    return { ok: true }
  })

  app.get(`${NOTE_ROUTE}/notes`, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const found = await findConnection(ctx)
    if (!found) return notFound(reply)
    const apiKey = found.key && decrypt(found.key)
    if (!apiKey) return reply.code(400).send({ error: 'invalid_key' }) // the server's secret changed: connect again

    let notes
    try {
      notes = await listNotes(apiKey, ctx.tenantId)
    } catch (error) {
      return problem(reply, error)
    }
    const { rows } = await ctx.pool.query<{ noteId: string; number: number; boardId: string }>(
      `SELECT i.external_id AS "noteId", c.number, c.board_id AS "boardId"
         FROM incoming_items i JOIN cards c ON c.id = i.card_id
        WHERE i.tenant_id = $1 AND i.source = 'granola'`,
      [ctx.tenantId],
    )
    const cards = new Map(rows.map((row) => [row.noteId, { id: `${ctx.prefix}-${row.number}`, boardId: row.boardId }]))
    return notes.map((note) => ({ ...note, card: cards.get(note.id) ?? null }))
  })

  /** One meeting with its people, talk time and transcript. */
  app.get(`${NOTE_ROUTE}/notes/:noteId`, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const { noteId } = request.params as { noteId: string }
    const found = await findConnection(ctx)
    if (!found || !isNoteId(noteId)) return notFound(reply)
    const apiKey = found.key && decrypt(found.key)
    if (!apiKey) return reply.code(400).send({ error: 'invalid_key' })
    try {
      return await readMeeting(apiKey, noteId)
    } catch (error) {
      return problem(reply, error)
    }
  })

  /** Remembers which card was made from a note. */
  app.post(`${NOTE_ROUTE}/notes/:noteId/card`, async (request, reply) => {
    const ctx = await requireAdmin(request, reply)
    if (!ctx) return
    const { noteId } = request.params as { noteId: string }
    const body = (request.body ?? {}) as Record<string, unknown>
    if (!isNoteId(noteId)) return notFound(reply)
    const card = await findCard(ctx, asText(body.cardId, 30), reply)
    if (!card) return
    await ctx.pool.query(
      `INSERT INTO incoming_items (tenant_id, source, external_id, title, board_id, status, card_id, decided_by, decided_at)
       VALUES ($1, 'granola', $2, $3, $4, 'imported', $5, $6, now())
       ON CONFLICT (tenant_id, source, external_id)
       DO UPDATE SET board_id = $4, card_id = $5, decided_by = $6, decided_at = now()`,
      [ctx.tenantId, noteId, card.title, card.board_id, card.id, ctx.userId],
    )
    return { ok: true }
  })
}
