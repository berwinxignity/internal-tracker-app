import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { audit } from '../audit.js'
import { note } from '../history.js'
import { dropFromS3, fileBytes, storeFile } from '../fileStore.js'
import { asText, findCard, forbid, isUuid, notFound, requireTenant } from './workspace.js'

/**
 * Files attached to a card itself (table card_attachments, card_level). Any kind of file is accepted, so none
 * is ever shown inside the page: it is only ever downloaded. Comment pictures are in details.ts.
 */
const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_FILES_PER_CARD = 20
/** The file travels as base64 text, a third larger than the file. */
const BODY_LIMIT = 15 * 1024 * 1024

/** A name that is safe to save under: no folders, no control characters. */
const cleanName = (name: string) => name.replace(/[\u0000-\u001f\u007f/\\]/g, ' ').trim()

/** The name in a download header, in any language (RFC 5987). */
const encodeName = (name: string) => encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)

async function openCard(request: FastifyRequest, reply: FastifyReply) {
  const ctx = await requireTenant(request, reply)
  if (!ctx) return null
  const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
  return card ? { ctx, card } : null
}

interface Row {
  id: string
  userId: string
  by: string
  name: string
  size: number
  at: Date
}

const SELECT = `SELECT a.id, a.uploader_id AS "userId", u.name AS "by", a.filename AS name, a.size, a.created_at AS at
                  FROM card_attachments a JOIN users u ON u.id = a.uploader_id
                 WHERE a.card_level AND a.comment_id IS NULL`

export async function cardFileRoutes(app: FastifyInstance) {
  app.get('/api/workspace/cards/:cardId/files', async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const { rows } = await ctx.pool.query<Row>(`${SELECT} AND a.card_id = $1 ORDER BY a.created_at`, [card.id])
    return rows.map(({ userId, ...file }) => ({ ...file, canRemove: ctx.isAdmin || userId === ctx.userId }))
  })

  app.post('/api/workspace/cards/:cardId/files', { bodyLimit: BODY_LIMIT }, async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const body = (request.body ?? {}) as Record<string, unknown>
    const name = cleanName(asText(body.name, 200))
    const data = typeof body.data === 'string' && /^[A-Za-z0-9+/]*={0,2}$/.test(body.data) ? Buffer.from(body.data, 'base64') : null
    if (!name || !data || data.length === 0 || data.length > MAX_FILE_BYTES) return reply.code(400).send({ error: 'invalid_file' })
    const { rows: counted } = await ctx.pool.query<{ total: number }>(
      'SELECT count(*)::int AS total FROM card_attachments WHERE card_id = $1 AND card_level',
      [card.id],
    )
    if (counted[0]!.total >= MAX_FILES_PER_CARD) return reply.code(400).send({ error: 'too_many_files' })
    const added = await ctx.pool.query<{ id: string }>(
      `INSERT INTO card_attachments (tenant_id, card_id, uploader_id, filename, content_type, inline_ok, size, data, storage_key, card_level)
       VALUES ($1, $2, $3, $4, 'application/octet-stream', false, $5, $6, $7, true) RETURNING id`,
      [ctx.tenantId, card.id, ctx.userId, name, data.length, ...(await storeFile(ctx.tenantId, data))],
    )
    const { rows } = await ctx.pool.query<Row>(`${SELECT} AND a.id = $1`, [added.rows[0]!.id])
    await note(ctx.pool, ctx, card, 'attached the file', name)
    await audit(ctx.pool, request, {
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      action: 'card.file_added',
      target: `${ctx.prefix}-${card.number} · ${card.title}`,
      change: `Added ${name}`,
    })
    const { userId: _own, ...file } = rows[0]!
    return { ...file, canRemove: true }
  })

  app.post('/api/workspace/cards/:cardId/files/:id/delete', async (request, reply) => {
    const found = await openCard(request, reply)
    if (!found) return
    const { ctx, card } = found
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const { rows } = await ctx.pool.query<Row>(`${SELECT} AND a.id = $1 AND a.card_id = $2`, [id, card.id])
    if (!rows[0]) return notFound(reply)
    if (!ctx.isAdmin && rows[0].userId !== ctx.userId) return forbid(reply)
    const removed = await ctx.pool.query<{ storage_key: string | null }>('DELETE FROM card_attachments WHERE id = $1 RETURNING storage_key', [id])
    await dropFromS3(removed.rows.map((row) => row.storage_key))
    await note(ctx.pool, ctx, card, 'removed the file', rows[0].name)
    await audit(ctx.pool, request, {
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      action: 'card.file_removed',
      target: `${ctx.prefix}-${card.number} · ${card.title}`,
      change: `Removed ${rows[0].name}`,
    })
    return { ok: true }
  })

  /** The file library: the newest files of every board the person may open. */
  app.get('/api/workspace/files', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { rows } = await ctx.pool.query<{ id: string; name: string; size: number; by: string; at: Date; number: number; title: string; boardId: string }>(
      `SELECT a.id, a.filename AS name, a.size, u.name AS "by", a.created_at AS at, c.number, c.title, c.board_id AS "boardId"
         FROM card_attachments a JOIN cards c ON c.id = a.card_id JOIN users u ON u.id = a.uploader_id
        WHERE a.card_level AND a.comment_id IS NULL AND c.deleted_at IS NULL
          AND ($1 OR EXISTS (SELECT 1 FROM board_memberships m WHERE m.board_id = c.board_id AND m.user_id = $2))
        ORDER BY a.created_at DESC LIMIT 500`,
      [ctx.isAdmin, ctx.userId],
    )
    return rows.map(({ number, title, ...file }) => ({ ...file, cardId: `${ctx.prefix}-${number}`, cardTitle: title }))
  })

  /** Only for people who can open the card's board. */
  app.get('/api/workspace/files/:id', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const { rows } = await ctx.pool.query<{ filename: string; data: Buffer | null; storage_key: string | null }>(
      `SELECT a.filename, a.data, a.storage_key FROM card_attachments a JOIN cards c ON c.id = a.card_id
        WHERE a.id = $1 AND a.card_level AND c.deleted_at IS NULL AND ($2 OR EXISTS (SELECT 1 FROM board_memberships m WHERE m.board_id = c.board_id AND m.user_id = $3))`,
      [id, ctx.isAdmin, ctx.userId],
    )
    const file = rows[0]
    if (!file) return notFound(reply)
    return reply
      .header('content-type', 'application/octet-stream')
      .header('content-disposition', `attachment; filename*=UTF-8''${encodeName(file.filename)}`)
      .header('x-content-type-options', 'nosniff')
      .header('content-security-policy', "default-src 'none'")
      .header('cache-control', 'private, no-store')
      .send(await fileBytes(file))
  })
}
