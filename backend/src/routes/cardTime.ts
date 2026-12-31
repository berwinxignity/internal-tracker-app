import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type pg from 'pg'
import { audit } from '../audit.js'
import { note } from '../history.js'
import { asText, findCard, forbid, inTransaction, isUuid, notFound, requireTenant, type Ctx } from './workspace.js'

/**
 * Hours spent on a card. Anyone who can open the card reads them and adds their own;
 * an entry is removed by the person who added it or by a Workspace Admin.
 * A person has at most one timer running; stopping it adds an entry.
 */
const PATH = '/api/workspace/cards/:cardId/time'
const DAY_MINUTES = 24 * 60

/** The signed-in person and a card they may open, or null when the answer is already sent. */
async function openCard(request: FastifyRequest, reply: FastifyReply) {
  const ctx = await requireTenant(request, reply)
  if (!ctx) return null
  const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
  return card ? { ctx, card } : null
}

interface Row {
  id: string
  userId: string
  name: string
  minutes: number
  note: string
  at: Date
}

const SELECT = `SELECT t.id, t.user_id AS "userId", u.name, t.minutes, t.note, t.created_at AS at
                  FROM card_time t JOIN users u ON u.id = t.user_id`

/** Time entries of the last three years on boards that are not deleted, for the reports. */
const REPORT = `SELECT c.board_id AS "boardId", c.number, t.user_id AS "userId", t.minutes, t.created_at AS at
                  FROM card_time t JOIN cards c ON c.id = t.card_id JOIN boards b ON b.id = c.board_id
                 WHERE b.state <> 'deleted' AND c.deleted_at IS NULL AND t.created_at > now() - interval '3 years'`

export const readable = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}` : `${minutes}m`)

/** Writes one Activity Log line about time on a card. */
const logTime = (
  ctx: Ctx,
  request: FastifyRequest,
  card: { number: number; title: string },
  action: 'card.timer_started' | 'card.time_added' | 'card.time_removed',
  change: string,
) => audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action, target: `${ctx.prefix}-${card.number} · ${card.title}`, change })

/** Writes "Timer stopped" in the Activity Log, when the timer added time. */
const logStop = (ctx: Ctx, request: FastifyRequest, stopped: { cardId: string; title: string; minutes: number } | null) =>
  stopped && stopped.minutes > 0
    ? audit(ctx.pool, request, {
        userId: ctx.userId,
        tenantId: ctx.tenantId,
        action: 'card.timer_stopped',
        target: `${stopped.cardId} · ${stopped.title}`,
        change: `Added ${readable(stopped.minutes)}`,
      })
    : undefined

/**
 * Ends the signed-in person's timer, if one is running, and adds its time.
 * Under a minute adds nothing; a timer left on for more than a day counts as a day.
 */
async function stopTimer(client: pg.PoolClient, ctx: Ctx) {
  const { rows } = await client.query<{ cardId: string; number: number; title: string; seconds: number }>(
    `DELETE FROM card_timer t USING cards c WHERE t.user_id = $1 AND c.id = t.card_id
     RETURNING t.card_id AS "cardId", c.number, c.title, extract(epoch FROM now() - t.started_at)::float AS seconds`,
    [ctx.userId],
  )
  const timer = rows[0]
  if (!timer) return null
  const minutes = timer.seconds < 60 ? 0 : Math.min(DAY_MINUTES, Math.round(timer.seconds / 60))
  const added =
    minutes > 0
      ? await client.query<{ id: string }>('INSERT INTO card_time (tenant_id, card_id, user_id, minutes) VALUES ($1, $2, $3, $4) RETURNING id', [
          ctx.tenantId,
          timer.cardId,
          ctx.userId,
          minutes,
        ])
      : null
  if (minutes > 0) {
    const { rows: at } = await client.query<{ id: string; board_id: string }>('SELECT id, board_id FROM cards WHERE id = $1', [timer.cardId])
    if (at[0]) await note(client, ctx, at[0], 'spent', readable(minutes))
  }
  return { cardId: `${ctx.prefix}-${timer.number}`, title: timer.title, minutes, entryId: added?.rows[0]!.id }
}

export async function cardTimeRoutes(app: FastifyInstance) {
  /** What was logged, by whom and when. Workspace Admins only: it shows each person's hours. */
  app.get('/api/workspace/reports/time', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const { rows } = await ctx.pool.query<{ boardId: string; number: number; userId: string; minutes: number; at: Date }>(REPORT)
    return rows.map(({ number, ...entry }) => ({ ...entry, cardId: `${ctx.prefix}-${number}` }))
  })

  app.get(PATH, async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const { rows } = await ctx.pool.query<Row>(`${SELECT} WHERE t.card_id = $1 ORDER BY t.created_at DESC`, [card.id])
    const timer = await ctx.pool.query<{ seconds: number }>(
      'SELECT extract(epoch FROM now() - started_at)::float AS seconds FROM card_timer WHERE user_id = $1 AND card_id = $2',
      [ctx.userId, card.id],
    )
    return {
      entries: rows.map(({ userId, ...row }) => ({ ...row, canRemove: ctx.isAdmin || userId === ctx.userId })),
      // How long, not since when: the clock of the device may be wrong.
      runningSeconds: timer.rows[0]?.seconds ?? null,
    }
  })

  app.post(`${PATH}/start`, async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const result = await inTransaction(ctx.pool, async (client) => {
      const running = await client.query('SELECT 1 FROM card_timer WHERE user_id = $1 AND card_id = $2', [ctx.userId, card.id])
      if (running.rowCount) return { other: null, started: false }
      const other = await stopTimer(client, ctx)
      const added = await client.query('INSERT INTO card_timer (user_id, tenant_id, card_id) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO NOTHING', [
        ctx.userId,
        ctx.tenantId,
        card.id,
      ])
      return { other, started: added.rowCount === 1 }
    })
    await logStop(ctx, request, result.other)
    if (result.started) await logTime(ctx, request, card, 'card.timer_started', 'Started the timer')
    const { other } = result
    return { stopped: other && { cardId: other.cardId, minutes: other.minutes } }
  })

  app.post(`${PATH}/stop`, async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const stopped = await inTransaction(ctx.pool, async (client) => {
      const running = await client.query('SELECT 1 FROM card_timer WHERE user_id = $1 AND card_id = $2', [ctx.userId, card.id])
      return running.rowCount ? stopTimer(client, ctx) : null
    })
    await logStop(ctx, request, stopped)
    if (!stopped?.entryId) return { entry: null }
    const { rows } = await ctx.pool.query<Row>(`${SELECT} WHERE t.id = $1`, [stopped.entryId])
    const { userId: _own, ...entry } = rows[0]!
    return { entry: { ...entry, canRemove: true } }
  })

  app.post(PATH, async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const body = (request.body ?? {}) as Record<string, unknown>
    const minutes = body.minutes
    if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > DAY_MINUTES) {
      return reply.code(400).send({ error: 'invalid_request' })
    }
    const added = await ctx.pool.query<{ id: string }>(
      'INSERT INTO card_time (tenant_id, card_id, user_id, minutes, note) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [ctx.tenantId, card.id, ctx.userId, minutes, asText(body.note, 300)],
    )
    const { rows } = await ctx.pool.query<Row>(`${SELECT} WHERE t.id = $1`, [added.rows[0]!.id])
    const { userId: _own, ...entry } = rows[0]!
    await logTime(ctx, request, card, 'card.time_added', `Added ${readable(minutes)}`)
    await note(ctx.pool, ctx, card, 'spent', readable(minutes))
    return { ...entry, canRemove: true }
  })

  app.post(`${PATH}/:id/delete`, async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const { rows } = await ctx.pool.query<{ userId: string; minutes: number }>('SELECT user_id AS "userId", minutes FROM card_time WHERE id = $1 AND card_id = $2', [id, card.id])
    if (!rows[0]) return notFound(reply)
    if (!ctx.isAdmin && rows[0].userId !== ctx.userId) return forbid(reply)
    await ctx.pool.query('DELETE FROM card_time WHERE id = $1', [id])
    await logTime(ctx, request, card, 'card.time_removed', `Removed ${readable(rows[0].minutes)}`)
    await note(ctx.pool, ctx, card, 'removed logged time of', readable(rows[0].minutes))
    return { ok: true }
  })
}
