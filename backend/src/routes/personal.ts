import type { FastifyInstance } from 'fastify'
import { asText, findCard, isUuid, notFound, requireTenant } from './workspace.js'

const MAX_REPLIES = 30

/**
 * Things only their writer sees: a private note on a card and saved replies. Every query is by the signed-in
 * person, a Workspace Admin included, and nothing here goes into the Activity Log.
 */
export async function personalRoutes(app: FastifyInstance) {
  app.get('/api/workspace/cards/:cardId/private-note', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const { rows } = await ctx.pool.query<{ body: string }>('SELECT body FROM card_private_notes WHERE card_id = $1 AND user_id = $2', [card.id, ctx.userId])
    return { note: rows[0]?.body ?? '' }
  })

  /** An empty note removes it. */
  app.post('/api/workspace/cards/:cardId/private-note', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const note = asText((request.body as Record<string, unknown> | undefined)?.note, 2000)
    if (!note) await ctx.pool.query('DELETE FROM card_private_notes WHERE card_id = $1 AND user_id = $2', [card.id, ctx.userId])
    else
      await ctx.pool.query(
        `INSERT INTO card_private_notes (card_id, user_id, body) VALUES ($1, $2, $3)
         ON CONFLICT (card_id, user_id) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`,
        [card.id, ctx.userId, note],
      )
    return { note }
  })

  app.get('/api/workspace/saved-replies', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { rows } = await ctx.pool.query('SELECT id, name, body FROM saved_replies WHERE user_id = $1 ORDER BY created_at', [ctx.userId])
    return rows
  })

  app.post('/api/workspace/saved-replies', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const name = asText(body.name, 60)
    const words = asText(body.body, 2000)
    const count = await ctx.pool.query<{ n: number }>('SELECT count(*)::int AS n FROM saved_replies WHERE user_id = $1', [ctx.userId])
    if (!name || !words || count.rows[0]!.n >= MAX_REPLIES) return reply.code(400).send({ error: 'invalid_request' })
    const { rows } = await ctx.pool.query('INSERT INTO saved_replies (user_id, name, body) VALUES ($1, $2, $3) RETURNING id, name, body', [ctx.userId, name, words])
    return rows[0]
  })

  app.post('/api/workspace/saved-replies/:id/delete', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    await ctx.pool.query('DELETE FROM saved_replies WHERE id = $1 AND user_id = $2', [id, ctx.userId])
    return { ok: true }
  })
}
