import { asRich } from '../checks.js'
import { mentionedIds, notify } from '../notify.js'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { audit, type AUDIT_ACTIONS } from '../audit.js'
import {
  asText,
  colorOf,
  findCard,
  inTransaction,
  isUuid,
  notFound,
  requireTenant,
  type CardRow,
  type Ctx,
} from './workspace.js'
import { isPicture } from '../images.js'
import { isDeepStrictEqual } from 'node:util'
import { note } from '../history.js'
import { dropFromS3, fileBytes, storeFile } from '../fileStore.js'

/**
 * Everything on the open card: description, checklist steps, comments (replies, likes, reactions, a picture with
 * pinned notes) and the activity list. Shapes match the front end's CardDetails. Comments and steps are
 * referred to by a number (seq), as on the screen. Rich text (description, comments) is stored as JSON text.
 */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] // never SVG: it can carry scripts

const parseRich = (text: string): unknown => {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

interface CommentRow {
  id: string
  seq: string
  card_id: string
  author_id: string
  author_name: string
  body: string
  created_at: Date
  edited_at: Date | null
  deleted_at: Date | null
  reply_seq: string | null
  likes: string[] | null
  reactions: Record<string, string[]>
  image_id: string | null
  pins: { x: number; y: number; note: string }[]
}

const COMMENT_SELECT = `
  SELECT cm.id, cm.seq, cm.card_id, cm.author_id, u.name AS author_name, cm.body, cm.created_at, cm.edited_at, cm.deleted_at,
         rp.seq AS reply_seq,
         (SELECT array_agg(lu.name ORDER BY cl.created_at) FROM comment_likes cl JOIN users lu ON lu.id = cl.user_id WHERE cl.comment_id = cm.id) AS likes,
         (SELECT coalesce(jsonb_object_agg(e.emoji, e.names), '{}'::jsonb)
            FROM (SELECT r.emoji, array_agg(ru.name ORDER BY r.created_at) AS names
                    FROM comment_reactions r JOIN users ru ON ru.id = r.user_id WHERE r.comment_id = cm.id GROUP BY r.emoji) e) AS reactions,
         a.id AS image_id,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('x', p.x::float8, 'y', p.y::float8, 'note', p.note) ORDER BY p.position), '[]'::jsonb)
            FROM attachment_pins p WHERE p.attachment_id = a.id) AS pins
    FROM card_comments cm
    JOIN users u ON u.id = cm.author_id
    LEFT JOIN card_comments rp ON rp.id = cm.reply_to
    LEFT JOIN card_attachments a ON a.comment_id = cm.id`

const toComment = (row: CommentRow) => ({
  id: Number(row.seq),
  author: { name: row.author_name, color: colorOf(row.author_id) },
  time: row.created_at.toISOString(),
  text: parseRich(row.body) ?? { type: 'doc', content: [{ type: 'paragraph' }] },
  ...(row.image_id && { image: { src: `/api/workspace/attachments/${row.image_id}`, pins: row.pins } }),
  ...(row.reply_seq && { replyTo: Number(row.reply_seq) }),
  ...(row.edited_at && { isEdited: true }),
  ...(row.deleted_at && { isDeleted: true }),
  likes: row.likes ?? [],
  reactions: row.reactions,
})

/** One comment of a card the person may open. */
async function findComment(ctx: Ctx, card: CardRow, seq: string, reply: FastifyReply): Promise<CommentRow | null> {
  const number = /^\d{1,15}$/.test(seq) ? Number(seq) : -1
  const { rows } = await ctx.pool.query<CommentRow>(`${COMMENT_SELECT} WHERE cm.card_id = $1 AND cm.seq = $2`, [card.id, number])
  if (!rows[0]) notFound(reply)
  return rows[0] ?? null
}

/**
 * One line of the workspace Activity Log about a card. It says what was done, never the text of a comment,
 * step or description.
 */
const logCard = (ctx: Ctx, request: FastifyRequest, card: CardRow, action: keyof typeof AUDIT_ACTIONS, change: string) =>
  audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action, target: `${ctx.prefix}-${card.number} · ${card.title}`, change })

export async function detailsRoutes(app: FastifyInstance) {
  /** Details of every card the person may open, so the board can show comment counts and the analytics can use the activity. */
  app.get('/api/workspace/details', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const cards = (
      await ctx.pool.query<{ id: string; number: number; body: string }>(
        `SELECT c.id, c.number, c.body FROM cards c
          WHERE c.deleted_at IS NULL AND ($1 OR EXISTS (SELECT 1 FROM board_memberships m WHERE m.board_id = c.board_id AND m.user_id = $2))`,
        [ctx.isAdmin, ctx.userId],
      )
    ).rows
    const ids = cards.map((card) => card.id)
    const [steps, comments, activity] = await Promise.all([
      ctx.pool.query<{ card_id: string; seq: string; text: string; done: boolean }>(
        'SELECT card_id, seq, text, done FROM card_steps WHERE card_id = ANY($1::uuid[]) ORDER BY position, seq',
        [ids],
      ),
      ctx.pool.query<CommentRow>(`${COMMENT_SELECT} WHERE cm.card_id = ANY($1::uuid[]) ORDER BY cm.created_at, cm.seq`, [ids]),
      ctx.pool.query<{ card_id: string; at: Date; detail: { who?: string; action?: string; result?: string; isReminder?: boolean } }>(
        `SELECT card_id, at, detail FROM activity WHERE card_id = ANY($1::uuid[]) AND kind = 'entry' ORDER BY at DESC, id DESC`,
        [ids],
      ),
    ])
    return Object.fromEntries(
      cards.map((card) => [
        `${ctx.prefix}-${card.number}`,
        {
          description: parseRich(card.body),
          steps: steps.rows.filter((row) => row.card_id === card.id).map((row) => ({ id: Number(row.seq), text: row.text, isDone: row.done })),
          comments: comments.rows.filter((row) => row.card_id === card.id).map(toComment),
          activity: activity.rows
            .filter((row) => row.card_id === card.id)
            .map((row) => ({
              time: row.at.toISOString(),
              who: row.detail.who ?? '',
              action: row.detail.action ?? '',
              ...(row.detail.result && { result: row.detail.result }),
              ...(row.detail.isReminder && { isReminder: true }),
            })),
        },
      ]),
    )
  })

  // ------------------------------------------------------------ description
  app.patch('/api/workspace/cards/:cardId/description', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const text = asRich((request.body as Record<string, unknown> | undefined)?.description)
    if (text === null) return reply.code(400).send({ error: 'invalid_request' })
    // "previous" is what the person started from. If someone saved since, theirs is not written over unseen.
    const previous = (request.body as Record<string, unknown>).previous
    const stored = parseRich((await ctx.pool.query<{ body: string }>('SELECT body FROM cards WHERE id = $1', [card.id])).rows[0]?.body ?? '')
    if (previous !== undefined && stored !== null && !isDeepStrictEqual(stored, previous)) return reply.code(409).send({ error: 'changed' })
    await ctx.pool.query('UPDATE cards SET body = $1, updated_at = now() WHERE id = $2', [text, card.id])
    await note(ctx.pool, ctx, card, 'changed the description')
    await logCard(ctx, request, card, 'card.updated', 'Changed: description')
    return { ok: true }
  })

  // ------------------------------------------------------------ steps
  app.post('/api/workspace/cards/:cardId/steps', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const text = asText((request.body as Record<string, unknown> | undefined)?.text, 300)
    if (!text) return reply.code(400).send({ error: 'invalid_request' })
    const { rows } = await ctx.pool.query<{ seq: string }>(
      `INSERT INTO card_steps (tenant_id, card_id, text, position)
       VALUES ($1, $2, $3, coalesce((SELECT max(position) + 1 FROM card_steps WHERE card_id = $2), 0)) RETURNING seq`,
      [ctx.tenantId, card.id, text],
    )
    await logCard(ctx, request, card, 'card.step_added', 'Added a step')
    await note(ctx.pool, ctx, card, 'added the step', text)
    return { id: Number(rows[0]!.seq), text, isDone: false }
  })

  app.patch('/api/workspace/cards/:cardId/steps/:seq', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { cardId, seq } = request.params as { cardId: string; seq: string }
    const card = await findCard(ctx, cardId, reply)
    if (!card) return
    if (!/^\d{1,15}$/.test(seq)) return notFound(reply)
    const body = (request.body ?? {}) as Record<string, unknown>
    const result = await ctx.pool.query<{ text: string }>(
      `UPDATE card_steps SET text = coalesce($3, text), done = coalesce($4, done) WHERE card_id = $1 AND seq = $2 RETURNING text`,
      [card.id, Number(seq), typeof body.text === 'string' && asText(body.text, 300) ? asText(body.text, 300) : null, typeof body.isDone === 'boolean' ? body.isDone : null],
    )
    if (result.rowCount !== 1) return notFound(reply)
    const change = body.isDone === true ? 'Completed a step' : body.isDone === false ? 'Reopened a step' : 'Renamed a step'
    await logCard(ctx, request, card, 'card.step_changed', change)
    const did = body.isDone === true ? 'completed the step' : body.isDone === false ? 'reopened the step' : 'edited the step'
    await note(ctx.pool, ctx, card, did, result.rows[0]!.text)
    return { ok: true }
  })

  app.post('/api/workspace/cards/:cardId/steps/:seq/delete', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { cardId, seq } = request.params as { cardId: string; seq: string }
    const card = await findCard(ctx, cardId, reply)
    if (!card) return
    if (!/^\d{1,15}$/.test(seq)) return notFound(reply)
    const removed = await ctx.pool.query<{ text: string }>('DELETE FROM card_steps WHERE card_id = $1 AND seq = $2 RETURNING text', [card.id, Number(seq)])
    if (removed.rows[0]) {
      await logCard(ctx, request, card, 'card.step_deleted', 'Deleted a step')
      await note(ctx.pool, ctx, card, 'deleted the step', removed.rows[0].text)
    }
    return { ok: true }
  })

  // ------------------------------------------------------------ comments
  /** A comment, with an optional reply target and an optional picture (a data address) with pinned notes. */
  app.post('/api/workspace/cards/:cardId/comments', { bodyLimit: 15 * 1024 * 1024 }, async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const text = asRich(body.text)
    if (text === null) return reply.code(400).send({ error: 'invalid_request' })

    let image: { type: string; bytes: Buffer; pins: { x: number; y: number; note: string }[] } | null = null
    if (body.image !== undefined && body.image !== null) {
      const picture = body.image as { src?: unknown; pins?: unknown }
      const match = typeof picture.src === 'string' ? /^data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=]+)$/.exec(picture.src) : null
      if (!match || !IMAGE_TYPES.includes(match[1]!)) return reply.code(400).send({ error: 'invalid_image' })
      const bytes = Buffer.from(match[2]!, 'base64')
      if (bytes.length > MAX_IMAGE_BYTES || !isPicture(match[1]!, bytes)) return reply.code(400).send({ error: 'invalid_image' })
      const pins = (Array.isArray(picture.pins) ? picture.pins : [])
        .slice(0, 30)
        .map((pin: { x?: unknown; y?: unknown; note?: unknown }) => ({ x: Number(pin.x), y: Number(pin.y), note: asText(pin.note, 500) }))
        .filter((pin) => pin.x >= 0 && pin.x <= 100 && pin.y >= 0 && pin.y <= 100)
      image = { type: match[1]!, bytes, pins }
    }

    const replyTo =
      typeof body.replyTo === 'number'
        ? (await ctx.pool.query<{ id: string }>('SELECT id FROM card_comments WHERE card_id = $1 AND seq = $2', [card.id, body.replyTo])).rows[0]?.id ?? null
        : null

    const commentId = randomUUID()
    await inTransaction(ctx.pool, async (client) => {
      await client.query(
        'INSERT INTO card_comments (id, tenant_id, card_id, author_id, body, reply_to) VALUES ($1, $2, $3, $4, $5, $6)',
        [commentId, ctx.tenantId, card.id, ctx.userId, text, replyTo],
      )
      if (image) {
        const attachment = await client.query<{ id: string }>(
          `INSERT INTO card_attachments (tenant_id, card_id, comment_id, uploader_id, filename, content_type, inline_ok, size, data, storage_key, card_level)
           VALUES ($1, $2, $3, $4, 'picture', $5, true, $6, $7, $8, false) RETURNING id`,
          [ctx.tenantId, card.id, commentId, ctx.userId, image.type, image.bytes.length, ...(await storeFile(ctx.tenantId, image.bytes))],
        )
        for (const [position, pin] of image.pins.entries()) {
          await client.query('INSERT INTO attachment_pins (attachment_id, position, x, y, note) VALUES ($1, $2, $3, $4, $5)', [
            attachment.rows[0]!.id,
            position,
            pin.x,
            pin.y,
            pin.note,
          ])
        }
      }
    })
    const row = (await ctx.pool.query<CommentRow>(`${COMMENT_SELECT} WHERE cm.id = $1`, [commentId])).rows[0]!
    await note(ctx.pool, ctx, card, replyTo === null ? 'commented' : 'replied to a comment')
    if (replyTo === null) await logCard(ctx, request, card, 'card.comment_added', image ? 'Added a comment with a picture' : 'Added a comment')
    else await logCard(ctx, request, card, 'card.comment_replied', 'Replied to a comment')

    // One notice for each person: a mention first, then a reply to them, then "comment on my card".
    const about = { pool: ctx.pool, tenantRef: ctx.tenantRef, boardId: card.board_id, cardId: card.id, actorId: ctx.userId }
    const mentioned = mentionedIds(JSON.parse(text))
    await notify({ ...about, kind: 'mentioned', userIds: mentioned })
    const replied = replyTo === null ? [] : (await ctx.pool.query<{ author_id: string }>('SELECT author_id FROM card_comments WHERE id = $1', [replyTo])).rows.map((item) => item.author_id)
    await notify({ ...about, kind: 'replied', userIds: replied.filter((id) => !mentioned.includes(id)) })
    await notify({ ...about, kind: 'commented', userIds: card.assignee_ids.filter((id) => !mentioned.includes(id) && !replied.includes(id)) })
    return toComment(row)
  })

  /** Only the author may change or delete their comment (the screen offers it only to them). */
  async function ownComment(request: FastifyRequest, reply: FastifyReply, ownerOnly: boolean) {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return null
    const { cardId, seq } = request.params as { cardId: string; seq: string }
    const card = await findCard(ctx, cardId, reply)
    if (!card) return null
    const comment = await findComment(ctx, card, seq, reply)
    if (!comment) return null
    if (ownerOnly && comment.author_id !== ctx.userId) {
      reply.code(403).send({ error: 'forbidden' })
      return null
    }
    return { ctx, card, comment }
  }

  app.patch('/api/workspace/cards/:cardId/comments/:seq', async (request, reply) => {
    const found = await ownComment(request, reply, true)
    if (!found || found.comment.deleted_at) return
    const text = asRich((request.body as Record<string, unknown> | undefined)?.text)
    if (text === null) return reply.code(400).send({ error: 'invalid_request' })
    await found.ctx.pool.query('UPDATE card_comments SET body = $1, edited_at = now() WHERE id = $2', [text, found.comment.id])
    await logCard(found.ctx, request, found.card, 'card.comment_edited', 'Edited a comment')
    return { ok: true }
  })

  /** Keeps the place of the comment, so replies to it still make sense. */
  app.post('/api/workspace/cards/:cardId/comments/:seq/delete', async (request, reply) => {
    const found = await ownComment(request, reply, true)
    if (!found) return
    const { pool } = found.ctx
    let storageKeys: (string | null)[] = []
    await inTransaction(pool, async (client) => {
      await client.query("UPDATE card_comments SET body = '', deleted_at = now() WHERE id = $1", [found.comment.id])
      const removed = await client.query<{ storage_key: string | null }>('DELETE FROM card_attachments WHERE comment_id = $1 RETURNING storage_key', [found.comment.id])
      storageKeys = removed.rows.map((row) => row.storage_key)
      await client.query('DELETE FROM comment_likes WHERE comment_id = $1', [found.comment.id])
      await client.query('DELETE FROM comment_reactions WHERE comment_id = $1', [found.comment.id])
    })
    await dropFromS3(storageKeys)
    if (!found.comment.deleted_at) await logCard(found.ctx, request, found.card, 'card.comment_deleted', 'Deleted a comment')
    return { ok: true }
  })

  app.post('/api/workspace/cards/:cardId/comments/:seq/like', async (request, reply) => {
    const found = await ownComment(request, reply, false)
    if (!found || found.comment.deleted_at) return
    const { pool, userId } = found.ctx
    const removed = await pool.query('DELETE FROM comment_likes WHERE comment_id = $1 AND user_id = $2', [found.comment.id, userId])
    if (removed.rowCount === 0) await pool.query('INSERT INTO comment_likes (comment_id, user_id) VALUES ($1, $2)', [found.comment.id, userId])
    return { ok: true }
  })

  app.post('/api/workspace/cards/:cardId/comments/:seq/reaction', async (request, reply) => {
    const found = await ownComment(request, reply, false)
    if (!found || found.comment.deleted_at) return
    const emoji = asText((request.body as Record<string, unknown> | undefined)?.emoji, 16)
    if (!emoji) return reply.code(400).send({ error: 'invalid_request' })
    const { pool, userId } = found.ctx
    const removed = await pool.query('DELETE FROM comment_reactions WHERE comment_id = $1 AND user_id = $2 AND emoji = $3', [found.comment.id, userId, emoji])
    if (removed.rowCount === 0) await pool.query('INSERT INTO comment_reactions (comment_id, user_id, emoji) VALUES ($1, $2, $3)', [found.comment.id, userId, emoji])
    return { ok: true }
  })

  // ------------------------------------------------------------ pictures
  /** The picture of a comment. Served only to people who can open the card's board; never run as a page or script. */
  app.get('/api/workspace/attachments/:id', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const { rows } = await ctx.pool.query<{ content_type: string; data: Buffer | null; storage_key: string | null }>(
      `SELECT a.content_type, a.data, a.storage_key FROM card_attachments a JOIN cards c ON c.id = a.card_id
        WHERE a.id = $1 AND c.deleted_at IS NULL AND ($2 OR EXISTS (SELECT 1 FROM board_memberships m WHERE m.board_id = c.board_id AND m.user_id = $3))`,
      [id, ctx.isAdmin, ctx.userId],
    )
    const picture = rows[0]
    if (!picture || !IMAGE_TYPES.includes(picture.content_type)) return notFound(reply)
    return reply
      .header('content-type', picture.content_type)
      .header('x-content-type-options', 'nosniff')
      .header('content-security-policy', "default-src 'none'")
      .header('cache-control', 'private, max-age=3600')
      .send(await fileBytes(picture))
  })
}
