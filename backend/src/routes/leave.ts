// Leave, card reminders and the Workspace Admin's notification centre.
import type { FastifyInstance } from 'fastify'
import { audit } from '../audit.js'
import { applyLeave, giveBack, TODAY, type Handover } from '../leave.js'
import { notify } from '../notify.js'
import { asText, findCard, forbid, isUuid, notFound, requireTenant, type Ctx } from './workspace.js'

const REASONS = new Set(['', 'Holiday', 'Medical', 'Personal', 'Other'])
const MAX_DAYS = 90
const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

/** Cards are "AL-146" on screen and ids in the database. */
async function cardIds(ctx: Ctx) {
  const { rows } = await ctx.pool.query<{ id: string; number: number; board_id: string }>('SELECT id, number, board_id FROM cards')
  return {
    fromKey: new Map(rows.map((row) => [`${ctx.prefix}-${row.number}`, row.id])),
    byId: new Map(rows.map((row) => [row.id, { key: `${ctx.prefix}-${row.number}`, boardId: row.board_id }])),
  }
}

export async function leaveRoutes(app: FastifyInstance) {
  // ---------------------------------------------------------------- leave
  app.get('/api/workspace/leave', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    await applyLeave(ctx.pool, ctx.tenantRef)
    const { byId } = await cardIds(ctx)
    const { rows } = await ctx.pool.query<{ user_id: string; start: string; end: string; reason: string; plan: Record<string, string>; handovers: Handover[]; give_back: boolean }>(
      `SELECT user_id, to_char(start_day, 'YYYY-MM-DD') AS start, to_char(end_day, 'YYYY-MM-DD') AS end, reason, plan, handovers, give_back FROM member_leave`,
    )
    return rows.map((row) => ({
      tenantId: String(ctx.tenantRef),
      memberId: row.user_id,
      start: row.start,
      end: row.end,
      // Only Workspace Admins and the person see the reason.
      reason: ctx.isAdmin || row.user_id === ctx.userId ? row.reason : '',
      plan: Object.fromEntries(Object.entries(row.plan).flatMap(([id, toId]) => (byId.has(id) ? [[byId.get(id)!.key, toId]] : []))),
      handovers: row.handovers.flatMap(({ cardId, toId, wasAssigned }) => {
        const card = byId.get(cardId)
        return card ? [{ boardId: card.boardId, cardId: card.key, toId, wasAssigned }] : []
      }),
      shouldGiveBack: row.give_back,
    }))
  })

  /** The person themself or a Workspace Admin. */
  async function leaveFor(request: Parameters<typeof requireTenant>[0], reply: Parameters<typeof requireTenant>[1]) {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return null
    const { memberId } = request.params as { memberId: string }
    if (!isUuid(memberId)) return void notFound(reply)
    if (!ctx.isAdmin && memberId !== ctx.userId) return void forbid(reply)
    const member = (
      await ctx.pool.query<{ name: string }>(
        `SELECT u.name FROM users u JOIN tenant_memberships m ON m.user_id = u.id WHERE u.id = $1 AND m.status = 'active'`,
        [memberId],
      )
    ).rows[0]
    return member ? { ctx, memberId, name: member.name } : void notFound(reply)
  }

  app.post('/api/workspace/leave/:memberId', async (request, reply) => {
    const found = await leaveFor(request, reply)
    if (!found) return
    const { ctx, memberId, name } = found
    const body = (request.body ?? {}) as Record<string, unknown>
    const { start, end } = body
    const reason = asText(body.reason, 20)
    if (!isDay(start) || !isDay(end) || end < start || (Date.parse(end) - Date.parse(start)) / 86_400_000 >= MAX_DAYS || !REASONS.has(reason)) {
      return reply.code(400).send({ error: 'invalid_request' })
    }
    const today = (await ctx.pool.query<{ day: string }>(`SELECT to_char(${TODAY}, 'YYYY-MM-DD') AS day`)).rows[0]!.day
    if (end < today) return reply.code(400).send({ error: 'invalid_request' })

    const { fromKey } = await cardIds(ctx)
    const plan: Record<string, string> = {}
    for (const [key, toId] of Object.entries((body.plan ?? {}) as Record<string, unknown>)) {
      const id = fromKey.get(key)
      if (id && isUuid(toId) && toId !== memberId) plan[id] = toId
    }
    const before = (await ctx.pool.query<{ handovers: Handover[] }>('SELECT handovers FROM member_leave WHERE user_id = $1', [memberId])).rows[0]
    // Cards no longer planned for the same person, or a leave moved to later, go back first.
    const kept: Handover[] = []
    for (const handover of before?.handovers ?? []) {
      if (start <= today && plan[handover.cardId] === handover.toId) kept.push(handover)
      else await giveBack(ctx.pool, ctx.tenantRef, memberId, handover)
    }
    await ctx.pool.query(
      `INSERT INTO member_leave (user_id, start_day, end_day, reason, plan, handovers, give_back) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE SET start_day = $2, end_day = $3, reason = $4, plan = $5, handovers = $6, give_back = $7`,
      [memberId, start, end, reason, JSON.stringify(plan), JSON.stringify(kept), body.shouldGiveBack !== false],
    )
    await applyLeave(ctx.pool, ctx.tenantRef)
    if (memberId !== ctx.userId) {
      const board = (await ctx.pool.query<{ board_id: string }>('SELECT board_id FROM board_memberships WHERE user_id = $1 LIMIT 1', [memberId])).rows[0]
      if (board) await notify({ pool: ctx.pool, tenantRef: ctx.tenantRef, userIds: [memberId], kind: 'leaveSet', boardId: board.board_id, actorId: ctx.userId })
    }
    await audit(ctx.pool, request, {
      userId: ctx.userId, tenantId: ctx.tenantId, action: before ? 'member.leave_updated' : 'member.leave_set', target: name, change: `${start} → ${end}`,
    })
    return { ok: true }
  })

  app.post('/api/workspace/leave/:memberId/end', async (request, reply) => {
    const found = await leaveFor(request, reply)
    if (!found) return
    const { ctx, memberId, name } = found
    const row = (await ctx.pool.query<{ handovers: Handover[]; give_back: boolean }>('DELETE FROM member_leave WHERE user_id = $1 RETURNING handovers, give_back', [memberId])).rows[0]
    if (!row) return notFound(reply)
    if (row.give_back) for (const handover of row.handovers) await giveBack(ctx.pool, ctx.tenantRef, memberId, handover)
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'member.leave_ended', target: name })
    return { ok: true }
  })

  // ---------------------------------------------------------------- reminders
  /** The last reminder sent by hand for each card the person can open. */
  app.get('/api/workspace/reminders', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { rows } = await ctx.pool.query<{ number: number; at: Date; sent_to: string[] }>(
      `SELECT DISTINCT ON (r.card_id) c.number, r.at, r.sent_to FROM card_reminders r JOIN cards c ON c.id = r.card_id
        WHERE r.sent_by IS NOT NULL AND ($2 OR EXISTS (SELECT 1 FROM board_memberships m WHERE m.board_id = c.board_id AND m.user_id = $1))
        ORDER BY r.card_id, r.at DESC`,
      [ctx.userId, ctx.isAdmin],
    )
    return Object.fromEntries(rows.map((row) => [`${ctx.prefix}-${row.number}`, { time: row.at, to: row.sent_to }]))
  })

  /** To everyone assigned except the sender, at most once a day. */
  app.post('/api/workspace/cards/:cardId/reminder', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const { rows } = await ctx.pool.query<{ id: string; name: string }>(
      'SELECT u.id, u.name FROM card_assignees a JOIN users u ON u.id = a.user_id WHERE a.card_id = $1 AND u.id <> $2',
      [card.id, ctx.userId],
    )
    if (rows.length === 0) return reply.code(400).send({ error: 'invalid_request' })
    const sent = await ctx.pool.query(
      `INSERT INTO card_reminders (card_id, sent_by, sent_to)
       SELECT $1, $2, $3 WHERE NOT EXISTS (SELECT 1 FROM card_reminders WHERE card_id = $1 AND sent_by IS NOT NULL AND at > now() - interval '20 hours')`,
      [card.id, ctx.userId, rows.map((row) => row.name)],
    )
    if (!sent.rowCount) return reply.code(429).send({ error: 'too_many' })
    const who = (await ctx.pool.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [ctx.userId])).rows[0]?.name ?? ''
    await ctx.pool.query(`INSERT INTO activity (tenant_id, card_id, board_id, actor_id, kind, detail) VALUES ($1, $2, $3, $4, 'entry', $5)`, [
      ctx.tenantId, card.id, card.board_id, ctx.userId,
      JSON.stringify({ who, action: 'sent a reminder to', result: new Intl.ListFormat('en-GB').format(rows.map((row) => row.name)), isReminder: true }),
    ])
    await notify({ pool: ctx.pool, tenantRef: ctx.tenantRef, userIds: rows.map((row) => row.id), kind: 'reminder', boardId: card.board_id, cardId: card.id, actorId: ctx.userId })
    await audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action: 'card.reminder_sent', target: `${ctx.prefix}-${card.number}`, change: 'Sent by hand' })
    return { ok: true }
  })

  // ---------------------------------------------------------------- notification centre
  app.get('/api/workspace/notifications', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const { rows } = await ctx.pool.query<{ id: string; kind: string; at: Date; board_id: string; number: number | null; actor_id: string | null; unread: boolean }>(
      `SELECT n.id, n.kind, n.at, n.board_id, c.number, n.actor_id, n.read_at IS NULL AS unread
         FROM notifications n LEFT JOIN cards c ON c.id = n.card_id AND c.deleted_at IS NULL
        WHERE n.user_id = $1 AND n.in_app AND n.at > now() - interval '90 days'
        ORDER BY n.at DESC, n.id DESC LIMIT 200`,
      [ctx.userId],
    )
    return rows.map((row) => ({
      id: Number(row.id),
      tenantId: String(ctx.tenantRef),
      // A reply reads like a comment on the screen.
      kind: row.kind === 'replied' ? 'commented' : row.kind === 'givenBack' ? 'handedOver' : row.kind,
      time: row.at,
      boardId: row.board_id,
      ...(row.number !== null && { cardId: `${ctx.prefix}-${row.number}` }),
      ...(row.actor_id && { memberId: row.actor_id }),
      isUnread: row.unread,
    }))
  })

  /** No id: all of them. */
  app.post('/api/workspace/notifications/read', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { id } = (request.body ?? {}) as { id?: unknown }
    await ctx.pool.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::bigint IS NULL OR id = $2)', [
      ctx.userId,
      Number.isInteger(id) ? id : null,
    ])
    return { ok: true }
  })
}
