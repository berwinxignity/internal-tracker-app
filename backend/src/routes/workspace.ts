import { note, readable } from '../history.js'
import { randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type pg from 'pg'
import { audit, type AUDIT_ACTIONS } from '../audit.js'
import { currentUser } from '../auth/sessions.js'
import { asRich } from '../checks.js'
import { notify } from '../notify.js'
import { poolForTenantRef } from '../db/pools.js'

/**
 * People, boards, stages and cards of the signed-in person's workspace. Answers use the shapes the front end
 * already has (Member, BoardRecord, Kanban), so the screens did not need to change.
 *
 * The workspace is never in the address: it comes from the sign-in, so one client can never read another's data.
 * A Workspace Admin (ADMIN) sees and manages every board. A User (MEMBER) sees only the boards they were given.
 */
export interface Ctx {
  pool: pg.Pool
  userId: string
  tenantRef: number
  tenantId: string
  isAdmin: boolean
  /** Cards are named from this: "Halcyon Freight" -> HF-146. */
  prefix: string
}

export const asText = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const asIds = (value: unknown): string[] => (Array.isArray(value) ? [...new Set(value.filter(isUuid))] : [])
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
/** A due date: a whole date from 2000 on, so a half-typed year is never saved. */
const isDueDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '2000-01-01' && !Number.isNaN(Date.parse(value))
const MAX_CARD_TITLE = 120

export async function requireTenant(request: FastifyRequest, reply: FastifyReply): Promise<Ctx | null> {
  const user = await currentUser(request)
  if (!user?.tenantRef || !user.userId) {
    reply.code(user ? 403 : 401).send({ error: user ? 'forbidden' : 'not_signed_in' })
    return null
  }
  const pool = await poolForTenantRef(user.tenantRef, true)
  const tenant = pool && (await pool.query<{ id: string; name: string }>('SELECT id, name FROM tenants')).rows[0]
  if (!pool || !tenant) {
    reply.code(401).send({ error: 'not_signed_in' })
    return null
  }
  const prefix = tenant.name.split(/[^\p{L}\p{N}]+/u).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase()
  return { pool, userId: user.userId, tenantRef: user.tenantRef, tenantId: tenant.id, isAdmin: user.role === 'tenant_admin', prefix }
}

export const forbid = (reply: FastifyReply) => reply.code(403).send({ error: 'forbidden' })
export const notFound = (reply: FastifyReply) => reply.code(404).send({ error: 'not_found' })

/** A colour number from 1 to 8 that never changes for a person (the front end shows it on their avatar). */
export const colorOf = (id: string) => (Number.parseInt(id.slice(0, 8), 16) % 8) + 1

interface BoardRow {
  id: string
  title: string
  description: string
  color: string
  state: string
  background: string | null
  reminder_days: number
  created: string
  member_ids: string[]
  is_starred: boolean
}

const BOARD_SELECT = `
  SELECT b.id, b.title, b.description, b.color, b.state, b.background, b.reminder_days,
         to_char(b.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS created,
         coalesce((SELECT array_agg(m.user_id ORDER BY m.created_at) FROM board_memberships m WHERE m.board_id = b.id), '{}') AS member_ids,
         EXISTS (SELECT 1 FROM board_stars s WHERE s.board_id = b.id AND s.user_id = $1) AS is_starred
    FROM boards b`

const toBoard = (ctx: Ctx, row: BoardRow) => ({
  id: row.id,
  tenantId: String(ctx.tenantRef),
  name: row.title,
  description: row.description,
  memberIds: row.member_ids,
  created: row.created,
  color: Number(row.color) || 1,
  isStarred: row.is_starred,
  background: row.background,
  status: row.state,
  reminderDays: row.reminder_days,
})

/** The boards this person may open (not deleted). */
async function visibleBoards(ctx: Ctx, onlyId?: string): Promise<BoardRow[]> {
  const { rows } = await ctx.pool.query<BoardRow>(
    `${BOARD_SELECT}
      WHERE b.state <> 'deleted'
        AND ($2::uuid IS NULL OR b.id = $2)
        AND ($3 OR EXISTS (SELECT 1 FROM board_memberships m WHERE m.board_id = b.id AND m.user_id = $1))
      ORDER BY b.created_at DESC`,
    [ctx.userId, onlyId ?? null, ctx.isAdmin],
  )
  return rows
}

export interface CardRow {
  id: string
  number: number
  board_id: string
  title: string
  column_id: string
  priority: string
  due: string | null
  /** Moments, not days: the screen works out the day in the chosen time zone. */
  created: Date
  closed: Date | null
  assignee_ids: string[]
  labels: string[]
  /** Time spent on it, in minutes. */
  minutes: number
  /** What the reviewer should check, and who wrote it. */
  review_note: string
  review_by: string | null
  /** The line left when work was paused. */
  stopped_note: string
  stopped_by: string | null
  stopped_at: Date | null
  /** A request for help; an empty note means there is none. */
  help_note: string
  help_from: string | null
  help_by: string | null
  help_taken: boolean
  /** The number of the card this one is part of. */
  parent_number: number | null
}

const toCard = (ctx: Ctx, row: CardRow) => ({
  id: `${ctx.prefix}-${row.number}`,
  title: row.title,
  stageId: row.column_id,
  priority: row.priority,
  labels: row.labels,
  due: row.due,
  assigneeIds: row.assignee_ids,
  created: row.created,
  closed: row.closed,
  minutes: row.minutes,
  reviewNote: row.review_note,
  reviewBy: row.review_by,
  stoppedNote: row.stopped_note,
  stoppedBy: row.stopped_by,
  stoppedAt: row.stopped_at,
  helpNote: row.help_note,
  helpFrom: row.help_from,
  helpBy: row.help_by,
  helpTaken: row.help_taken,
  parentId: row.parent_number === null ? null : `${ctx.prefix}-${row.parent_number}`,
})

export const CARD_SELECT = `
  SELECT c.id, c.number, c.board_id, c.title, c.column_id, c.priority,
         to_char(c.due_date, 'YYYY-MM-DD') AS due,
         c.created_at AS created,
         c.closed_at AS closed,
         c.review_note,
         (SELECT u.name FROM users u WHERE u.id = c.review_note_by) AS review_by,
         c.stopped_note,
         (SELECT u.name FROM users u WHERE u.id = c.stopped_by) AS stopped_by,
         c.stopped_at,
         c.help_note,
         c.help_from,
         (SELECT u.name FROM users u WHERE u.id = c.help_by) AS help_by,
         c.help_taken,
         (SELECT p.number FROM cards p WHERE p.id = c.parent_id AND p.deleted_at IS NULL) AS parent_number,
         coalesce((SELECT array_agg(a.user_id ORDER BY a.created_at) FROM card_assignees a WHERE a.card_id = c.id), '{}') AS assignee_ids,
         coalesce((SELECT array_agg(t.title ORDER BY t.title) FROM card_tags ct JOIN tags t ON t.id = ct.tag_id WHERE ct.card_id = c.id), '{}') AS labels,
         coalesce((SELECT sum(tm.minutes) FROM card_time tm WHERE tm.card_id = c.id), 0)::int AS minutes
    FROM cards c`

/** "HF-146" -> the card with number 146. Only people who can open its board may use it. */
export async function findCard(ctx: Ctx, displayId: string, reply: FastifyReply): Promise<CardRow | null> {
  const number = Number(/-(\d{1,9})$/.exec(displayId)?.[1])
  if (!Number.isInteger(number)) {
    notFound(reply)
    return null
  }
  const { rows } = await ctx.pool.query<CardRow>(
    `${CARD_SELECT} WHERE c.number = $1 AND c.deleted_at IS NULL AND ($2 OR EXISTS (SELECT 1 FROM board_memberships m WHERE m.board_id = c.board_id AND m.user_id = $3))`,
    [number, ctx.isAdmin, ctx.userId],
  )
  const row = rows[0]
  if (!row) notFound(reply)
  return row ?? null
}

/** Puts the cards of one stage in the given order. */
async function renumber(client: pg.PoolClient, ids: string[]) {
  if (ids.length === 0) return
  await client.query(
    `UPDATE cards SET position = v.p
       FROM (SELECT unnest($1::uuid[]) AS id, generate_subscripts($1::uuid[], 1) AS p) v
      WHERE cards.id = v.id`,
    [ids],
  )
}

const stageCards = async (client: pg.PoolClient, columnId: string, exceptId?: string) =>
  (
    await client.query<{ id: string }>('SELECT id FROM cards WHERE column_id = $1 AND deleted_at IS NULL AND ($2::uuid IS NULL OR id <> $2) ORDER BY position, number', [
      columnId,
      exceptId ?? null,
    ])
  ).rows.map((row) => row.id)

export async function inTransaction<T>(pool: pg.Pool, work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

/** Only active people of this workspace can be assigned or given a board. */
async function activeUserIds(ctx: Ctx, ids: string[], role?: 'MEMBER'): Promise<string[]> {
  if (ids.length === 0) return []
  const { rows } = await ctx.pool.query<{ user_id: string }>(
    `SELECT user_id FROM tenant_memberships WHERE user_id = ANY($1::uuid[]) AND status = 'active' AND ($2::text IS NULL OR tenant_role = $2)`,
    [ids, role ?? null],
  )
  return rows.map((row) => row.user_id)
}

/** A card can only be given to people who can open its board: Workspace Admins and those with access. */
async function assignableIds(ctx: Ctx, boardId: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return []
  const { rows } = await ctx.pool.query<{ user_id: string }>(
    `SELECT m.user_id FROM tenant_memberships m
      WHERE m.user_id = ANY($1::uuid[]) AND m.status = 'active'
        AND (m.tenant_role = 'ADMIN' OR EXISTS (SELECT 1 FROM board_memberships b WHERE b.board_id = $2 AND b.user_id = m.user_id))`,
    [ids, boardId],
  )
  return rows.map((row) => row.user_id)
}

/**
 * The assignees asked for, or null when one of them may not be on the card (or is nobody). Someone already on
 * the card may stay, for example a person who was deactivated since.
 */
async function checkedAssignees(ctx: Ctx, boardId: string, value: unknown, cardId?: string): Promise<string[] | null> {
  if (value === undefined) return []
  if (!Array.isArray(value) || !value.every(isUuid)) return null
  const ids = [...new Set(value.map((id) => id.toLowerCase()))]
  const allowed = new Set(await assignableIds(ctx, boardId, ids))
  if (cardId) {
    const { rows } = await ctx.pool.query<{ user_id: string }>('SELECT user_id FROM card_assignees WHERE card_id = $1', [cardId])
    for (const row of rows) allowed.add(row.user_id)
  }
  return ids.every((id) => allowed.has(id)) ? ids : null
}

/** Longer titles are refused, not cut. */
const isTooLong = (title: unknown) => typeof title === 'string' && title.trim().length > MAX_CARD_TITLE

/** Replaces who is assigned to a card. */
async function setAssignees(client: pg.PoolClient, ctx: Ctx, cardId: string, userIds: string[]) {
  await client.query('DELETE FROM card_assignees WHERE card_id = $1', [cardId])
  for (const userId of userIds) {
    await client.query('INSERT INTO card_assignees (tenant_id, card_id, user_id) VALUES ($1, $2, $3)', [ctx.tenantId, cardId, userId])
  }
}

/** Replaces the labels of a card. A label is a "tag"; new ones are created as they are used. */
async function setLabels(client: pg.PoolClient, ctx: Ctx, cardId: string, labels: string[]) {
  await client.query('DELETE FROM card_tags WHERE card_id = $1', [cardId])
  for (const title of labels) {
    const tag = await client.query<{ id: string }>(
      `INSERT INTO tags (tenant_id, title) VALUES ($1, $2)
       ON CONFLICT (tenant_id, title) DO UPDATE SET title = EXCLUDED.title RETURNING id`,
      [ctx.tenantId, title],
    )
    await client.query('INSERT INTO card_tags (tenant_id, card_id, tag_id) VALUES ($1, $2, $3)', [ctx.tenantId, cardId, tag.rows[0]!.id])
  }
}

async function stageOf(ctx: Ctx, boardId: string, stageId: unknown): Promise<{ id: string; kind: string } | null> {
  if (!isUuid(stageId)) return null
  const { rows } = await ctx.pool.query<{ id: string; kind: string }>('SELECT id, kind FROM board_columns WHERE id = $1 AND board_id = $2', [stageId, boardId])
  return rows[0] ?? null
}

/** Writes one line of the Activity Log for the signed-in person. */
const log = (ctx: Ctx, request: FastifyRequest, action: keyof typeof AUDIT_ACTIONS, target: string, change: string) =>
  audit(ctx.pool, request, { userId: ctx.userId, tenantId: ctx.tenantId, action, target, change })

const cardName = (ctx: Ctx, card: { number: number; title: string }) => `${ctx.prefix}-${card.number} · ${card.title}`

const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** Writes under "Activity" what a change to a card really changed. */
async function noteChanges(ctx: Ctx, body: Record<string, unknown>, before: CardRow, after: CardRow) {
  const say = (action: string, result?: string, who?: string, card: { id: string; board_id: string } = after) =>
    note(ctx.pool, ctx, card, action, result, who)
  const nameOf = async (userId: string) => (await ctx.pool.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [userId])).rows[0]?.name ?? ''

  if (after.title !== before.title) await say('renamed the card to', after.title)
  if (after.priority !== before.priority) await say(`changed priority ${before.priority} →`, after.priority)
  if (after.due !== before.due) {
    if (after.due) await say('changed the due date to', dayFormat.format(new Date(after.due)).replace('Sept', 'Sep'))
    else await say('removed the due date')
  }
  for (const label of after.labels.filter((item) => !before.labels.includes(item))) await say('added the label', label)
  for (const label of before.labels.filter((item) => !after.labels.includes(item))) await say('removed the label', label)
  if (before.assignee_ids.length > 1 && after.assignee_ids.length === 0) await say('removed every assignee')
  else {
    for (const id of after.assignee_ids.filter((item) => !before.assignee_ids.includes(item))) await say('was assigned', undefined, await nameOf(id))
    for (const id of before.assignee_ids.filter((item) => !after.assignee_ids.includes(item))) await say('was unassigned', undefined, await nameOf(id))
  }
  if (typeof body.reviewNote === 'string' && after.review_note !== before.review_note) {
    await say(after.review_note ? 'wrote a note for the reviewer' : 'removed the note for the reviewer')
  }
  if (typeof body.stopped === 'string') await say(after.stopped_note ? 'stopped work here:' : 'continued the work', after.stopped_note || undefined)
  if (body.help === null) await say('closed the help request')
  else if (body.help && after.help_from) await say('asked for help from', await nameOf(after.help_from))
  if (after.help_taken && !before.help_taken) await say('is helping')
  if (after.parent_number !== before.parent_number) {
    const self = `${ctx.prefix}-${after.number}`
    const parentOf = async (number: number) =>
      (await ctx.pool.query<{ id: string; board_id: string }>('SELECT id, board_id FROM cards WHERE number = $1', [number])).rows[0]
    if (before.parent_number !== null) {
      const old = await parentOf(before.parent_number)
      if (old) await say('removed the child card', self, undefined, old)
      await say('took this card out of', `${ctx.prefix}-${before.parent_number}`)
    }
    if (after.parent_number !== null) {
      const parent = await parentOf(after.parent_number)
      if (parent) await say('added the child card', self, undefined, parent)
    }
  }
}

const stageName = async (ctx: Ctx, stageId: string) =>
  (await ctx.pool.query<{ name: string }>('SELECT name FROM board_columns WHERE id = $1', [stageId])).rows[0]?.name ?? ''

export async function workspaceRoutes(app: FastifyInstance) {
  // ---------------------------------------------------------------- people
  app.get('/api/workspace/people', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { rows } = await ctx.pool.query<{ id: string; name: string; email: string; tenant_role: string; status: string; joined: Date; photo: string | null }>(
      `SELECT u.id, u.name, u.email, m.tenant_role, m.status, u.photo,
              m.joined_at AS joined
         FROM users u JOIN tenant_memberships m ON m.user_id = u.id
        WHERE m.status <> 'removed'
          -- A User sees only the people of their boards: members, Workspace Admins, and who wrote or is assigned there.
          AND ($1 OR u.id = $2 OR m.tenant_role = 'ADMIN' OR EXISTS (
                SELECT 1 FROM board_memberships mine
                 WHERE mine.user_id = $2 AND (
                       EXISTS (SELECT 1 FROM board_memberships b WHERE b.board_id = mine.board_id AND b.user_id = u.id)
                    OR EXISTS (SELECT 1 FROM cards c JOIN card_comments k ON k.card_id = c.id WHERE c.board_id = mine.board_id AND k.author_id = u.id)
                    OR EXISTS (SELECT 1 FROM cards c JOIN card_assignees a ON a.card_id = c.id WHERE c.board_id = mine.board_id AND a.user_id = u.id))))
        ORDER BY m.joined_at`,
      [ctx.isAdmin, ctx.userId],
    )
    return rows.map((row) => ({
      id: row.id,
      tenantId: String(ctx.tenantRef),
      name: row.name,
      // Email addresses of others are for Workspace Admins only.
      email: ctx.isAdmin || row.id === ctx.userId ? row.email : '',
      role: row.tenant_role === 'ADMIN' ? 'Workspace Admin' : 'User',
      status: row.status === 'active' ? 'Active' : 'Inactive',
      color: colorOf(row.id),
      joined: row.joined,
      photo: row.photo,
    }))
  })

  // ---------------------------------------------------------------- boards
  app.get('/api/workspace/boards', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    return (await visibleBoards(ctx)).map((row) => toBoard(ctx, row))
  })

  app.post('/api/workspace/boards', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const body = (request.body ?? {}) as Record<string, unknown>
    const name = asText(body.name, 100)
    if (name.length < 2) return reply.code(400).send({ error: 'invalid_request' })
    const memberIds = await activeUserIds(ctx, asIds(body.memberIds), 'MEMBER')

    const boardId = randomUUID()
    await inTransaction(ctx.pool, async (client) => {
      // Colours 1 to 6 are given to new boards in turn.
      const count = (await client.query<{ n: number }>("SELECT count(*)::int AS n FROM boards WHERE state <> 'deleted'")).rows[0]!.n
      await client.query(
        `INSERT INTO boards (id, tenant_id, title, color, description, created_by) VALUES ($1, $2, $3, $4, $5, $6)`,
        [boardId, ctx.tenantId, name, String((count % 6) + 1), asText(body.description, 500), ctx.userId],
      )
      // Every new board starts with these stages; the last one is the Done stage.
      const stages: [string, string][] = [['To Do', 'normal'], ['In Progress', 'normal'], ['Done', 'done']]
      for (const [position, [stage, kind]] of stages.entries()) {
        const tone = kind === 'done' ? null : position + 1
        await client.query('INSERT INTO board_columns (tenant_id, board_id, name, position, kind, tone) VALUES ($1, $2, $3, $4, $5, $6)', [ctx.tenantId, boardId, stage, position, kind, tone])
      }
      for (const userId of memberIds) {
        await client.query(
          `INSERT INTO board_memberships (tenant_id, board_id, user_id, board_role, granted_by) VALUES ($1, $2, $3, 'CONTRIBUTOR', $4)`,
          [ctx.tenantId, boardId, userId, ctx.userId],
        )
      }
    })
    await log(ctx, request, 'board.created', name, 'Board created')
    const row = (await visibleBoards(ctx, boardId))[0]
    return row ? toBoard(ctx, row) : reply.code(500).send({ error: 'server_error' })
  })

  app.patch('/api/workspace/boards/:id', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const existing = (await visibleBoards(ctx, id))[0]
    if (!existing) return notFound(reply)
    const body = (request.body ?? {}) as Record<string, unknown>

    // Starring is personal; everything else changes the board for everyone and is for Workspace Admins.
    const onlyStar = Object.keys(body).every((key) => key === 'isStarred')
    if (!ctx.isAdmin && !onlyStar) return forbid(reply)

    let given: string[] = []
    await inTransaction(ctx.pool, async (client) => {
      if (typeof body.isStarred === 'boolean') {
        if (body.isStarred) await client.query('INSERT INTO board_stars (board_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, ctx.userId])
        else await client.query('DELETE FROM board_stars WHERE board_id = $1 AND user_id = $2', [id, ctx.userId])
      }
      const sets: string[] = []
      const values: unknown[] = []
      const set = (column: string, value: unknown) => {
        values.push(value)
        sets.push(`${column} = $${values.length}`)
      }
      if (typeof body.name === 'string' && asText(body.name, 100).length >= 2) set('title', asText(body.name, 100))
      if (typeof body.description === 'string') set('description', asText(body.description, 500))
      if (body.background === null || (typeof body.background === 'string' && /^[sg][1-6]$/.test(body.background))) set('background', body.background)
      if (body.status === 'active' || body.status === 'archived' || body.status === 'deleted') set('state', body.status)
      if (typeof body.reminderDays === 'number' && [0, 3, 6, 10, 14].includes(body.reminderDays)) set('reminder_days', body.reminderDays)
      if (sets.length) {
        values.push(id)
        await client.query(`UPDATE boards SET ${sets.join(', ')} WHERE id = $${values.length}`, values)
      }

      if (Array.isArray(body.memberIds)) {
        const wanted = new Set(await activeUserIds(ctx, asIds(body.memberIds), 'MEMBER'))
        const had = new Set(existing.member_ids)
        given = [...wanted].filter((userId) => !had.has(userId))
        for (const userId of had) {
          if (wanted.has(userId)) continue
          await client.query('DELETE FROM board_memberships WHERE board_id = $1 AND user_id = $2', [id, userId])
          await client.query('DELETE FROM board_stars WHERE board_id = $1 AND user_id = $2', [id, userId])
          // People who lose access are also taken off the board's cards.
          await client.query(
            'DELETE FROM card_assignees WHERE user_id = $2 AND card_id IN (SELECT id FROM cards WHERE board_id = $1)',
            [id, userId],
          )
        }
        for (const userId of wanted) {
          if (had.has(userId)) continue
          await client.query(
            `INSERT INTO board_memberships (tenant_id, board_id, user_id, board_role, granted_by) VALUES ($1, $2, $3, 'CONTRIBUTOR', $4)`,
            [ctx.tenantId, id, userId, ctx.userId],
          )
        }
      }
    })
    await notify({ pool: ctx.pool, tenantRef: ctx.tenantRef, userIds: given, kind: 'access', boardId: id, actorId: ctx.userId })
    if (!onlyStar) {
      if (body.status === 'archived') await log(ctx, request, 'board.archived', existing.title, 'Board archived')
      else if (body.status === 'deleted') await log(ctx, request, 'board.deleted', existing.title, 'Board deleted')
      else if (body.status === 'active') await log(ctx, request, 'board.restored', existing.title, 'Board restored')
      else if (Array.isArray(body.memberIds)) await log(ctx, request, 'board_access.changed', existing.title, 'People with access changed')
      else {
        const changed = Object.keys(body).filter((key) => ['name', 'description', 'background', 'reminderDays'].includes(key))
        if (changed.length) await log(ctx, request, 'board.updated', existing.title, `Changed: ${changed.join(', ')}`)
      }
    }
    const row = (await visibleBoards(ctx, id))[0]
    return row ? toBoard(ctx, row) : { ok: true } // a deleted board is no longer visible
  })

  // ---------------------------------------------------------------- stages and cards of every board
  app.get('/api/workspace/kanban', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const boards = await visibleBoards(ctx)
    const boardIds = boards.map((board) => board.id)
    const stages = await ctx.pool.query<{ id: string; board_id: string; name: string; kind: string; tone: number | null }>(
      'SELECT id, board_id, name, kind, tone FROM board_columns WHERE board_id = ANY($1::uuid[]) ORDER BY position',
      [boardIds],
    )
    const cards = await ctx.pool.query<CardRow>(`${CARD_SELECT} WHERE c.board_id = ANY($1::uuid[]) AND c.deleted_at IS NULL ORDER BY c.position, c.number`, [boardIds])
    return Object.fromEntries(
      boardIds.map((boardId) => [
        boardId,
        {
          stages: stages.rows.filter((row) => row.board_id === boardId).map((row) => ({ id: row.id, name: row.name, isDone: row.kind === 'done', tone: row.tone ?? undefined })),
          cards: cards.rows.filter((row) => row.board_id === boardId).map((row) => toCard(ctx, row)),
        },
      ]),
    )
  })

  async function boardForWrite(ctx: Ctx, request: FastifyRequest, reply: FastifyReply, adminOnly: boolean) {
    const { id } = request.params as { id: string }
    const board = isUuid(id) ? (await visibleBoards(ctx, id))[0] : undefined
    if (!board) return void notFound(reply)
    if (adminOnly && !ctx.isAdmin) return void forbid(reply)
    return board
  }

  app.post('/api/workspace/boards/:id/stages', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const board = await boardForWrite(ctx, request, reply, true)
    if (!board) return
    const name = asText((request.body as Record<string, unknown> | undefined)?.name, 60)
    if (!name) return reply.code(400).send({ error: 'invalid_request' })
    // The new stage takes the colour used least on this board.
    const { rows } = await ctx.pool.query<{ id: string; tone: number }>(
      `INSERT INTO board_columns (tenant_id, board_id, name, position, tone)
       VALUES ($1, $2, $3, coalesce((SELECT max(position) + 1 FROM board_columns WHERE board_id = $2), 0),
               (SELECT g FROM generate_series(1, 6) g LEFT JOIN board_columns c ON c.board_id = $2 AND c.tone = g
                 GROUP BY g ORDER BY count(c.id), g LIMIT 1))
       RETURNING id, tone`,
      [ctx.tenantId, board.id, name],
    )
    await log(ctx, request, 'stage.created', board.title, `Added ${name}`)
    return { id: rows[0]!.id, name, isDone: false, tone: rows[0]!.tone }
  })

  app.post('/api/workspace/boards/:id/stages/:stageId/move', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const board = await boardForWrite(ctx, request, reply, true)
    if (!board) return
    const { stageId } = request.params as { stageId: string }
    const direction = (request.body as Record<string, unknown> | undefined)?.direction
    if (!isUuid(stageId) || (direction !== -1 && direction !== 1)) return reply.code(400).send({ error: 'invalid_request' })
    await inTransaction(ctx.pool, async (client) => {
      const ids = (await client.query<{ id: string }>('SELECT id FROM board_columns WHERE board_id = $1 ORDER BY position', [board.id])).rows.map((row) => row.id)
      const from = ids.indexOf(stageId)
      const to = from + direction
      if (from < 0 || to < 0 || to >= ids.length) return
      ids.splice(to, 0, ...ids.splice(from, 1))
      await client.query(
        `UPDATE board_columns SET position = v.p FROM (SELECT unnest($1::uuid[]) AS id, generate_subscripts($1::uuid[], 1) AS p) v WHERE board_columns.id = v.id`,
        [ids],
      )
    })
    return { ok: true }
  })

  /** Moves the cards of the stage to another one, then deletes it. */
  app.post('/api/workspace/boards/:id/stages/:stageId/delete', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const board = await boardForWrite(ctx, request, reply, true)
    if (!board) return
    const { stageId } = request.params as { stageId: string }
    const target = await stageOf(ctx, board.id, (request.body as Record<string, unknown> | undefined)?.targetId)
    const stage = await stageOf(ctx, board.id, stageId)
    if (!target || !stage || target.id === stage.id || stage.kind === 'done') return reply.code(400).send({ error: 'invalid_request' })
    const removed = await stageName(ctx, stage.id)
    await inTransaction(ctx.pool, async (client) => {
      const existing = await stageCards(client, target.id)
      const moving = await stageCards(client, stage.id)
      // Cards moved into the Done stage are closed today; out of it, opened again.
      await client.query(
        `UPDATE cards SET column_id = $1, updated_at = now(), closed_at = CASE WHEN $2 THEN coalesce(closed_at, now()) ELSE NULL END WHERE column_id = $3`,
        [target.id, target.kind === 'done', stage.id],
      )
      await renumber(client, [...existing, ...moving])
      await client.query('DELETE FROM board_columns WHERE id = $1', [stage.id])
    })
    await log(ctx, request, 'stage.deleted', board.title, `Deleted ${removed}`)
    return { ok: true }
  })

  app.post('/api/workspace/boards/:id/cards', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const board = await boardForWrite(ctx, request, reply, false)
    if (!board) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const title = asText(body.title, MAX_CARD_TITLE)
    const stage = await stageOf(ctx, board.id, body.stageId)
    const assignees = await checkedAssignees(ctx, board.id, body.assigneeIds)
    // Saved together with the card: a card is never made without the description that was typed for it.
    const description = body.description === undefined ? undefined : asRich(body.description)
    if (!title || isTooLong(body.title) || !stage || !assignees || description === null) return reply.code(400).send({ error: 'invalid_request' })

    const cardId = await inTransaction(ctx.pool, async (client) => {
      // Numbers are never used twice: each card takes the next one of the workspace.
      const number = (
        await client.query<{ number: number }>('UPDATE tenants SET next_card_number = next_card_number + 1 RETURNING next_card_number - 1 AS number')
      ).rows[0]!.number
      const id = randomUUID()
      await client.query(
        `INSERT INTO cards (id, tenant_id, board_id, column_id, number, position, title, created_by, closed_at, body)
         VALUES ($1, $2, $3, $4, $5, coalesce((SELECT max(position) + 1 FROM cards WHERE column_id = $4), 0), $6, $7,
                 CASE WHEN $8 THEN now() ELSE NULL END, $9)`,
        [id, ctx.tenantId, board.id, stage.id, number, title, ctx.userId, stage.kind === 'done', description ?? ''],
      )
      await setAssignees(client, ctx, id, assignees)
      const who = (await client.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [ctx.userId])).rows[0]?.name ?? ''
      await client.query(
        `INSERT INTO activity (tenant_id, card_id, board_id, actor_id, kind, detail) VALUES ($1, $2, $3, $4, 'entry', $5)`,
        [ctx.tenantId, id, board.id, ctx.userId, JSON.stringify({ who, action: 'created the card' })],
      )
      return id
    })
    const row = (await ctx.pool.query<CardRow>(`${CARD_SELECT} WHERE c.id = $1`, [cardId])).rows[0]!
    if (typeof body.fromCard === 'string') {
      const from = Number(/-(\d{1,9})$/.exec(body.fromCard)?.[1])
      const { rows } = await ctx.pool.query<{ id: string; board_id: string }>('SELECT id, board_id FROM cards WHERE number = $1 AND board_id = $2', [
        Number.isInteger(from) ? from : 0,
        board.id,
      ])
      if (rows[0]) await note(ctx.pool, ctx, rows[0], 'made a card from a comment:', `${ctx.prefix}-${row.number}`)
    }
    await log(ctx, request, 'card.created', cardName(ctx, row), `Added to ${await stageName(ctx, stage.id)}`)
    await notify({ pool: ctx.pool, tenantRef: ctx.tenantRef, userIds: row.assignee_ids, kind: 'assigned', boardId: row.board_id, cardId: row.id, actorId: ctx.userId })
    return toCard(ctx, row)
  })

  app.patch('/api/workspace/cards/:cardId', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const body = (request.body ?? {}) as Record<string, unknown>
    // Checked before anything is saved, so a refused request changes nothing.
    const checks: Record<string, (value: unknown) => boolean> = {
      title: (value) => asText(value, MAX_CARD_TITLE) !== '',
      priority: (value) => value === 'Low' || value === 'Medium' || value === 'High',
      due: (value) => value === null || isDueDay(value),
      labels: (value) => Array.isArray(value) && value.every((label) => typeof label === 'string'),
      reviewNote: (value) => typeof value === 'string',
      stopped: (value) => typeof value === 'string',
      helpTaken: (value) => typeof value === 'boolean',
      assigneeIds: (value) => Array.isArray(value),
      help: (value) => typeof value === 'object',
      parentId: (value) => value === null || typeof value === 'string',
    }
    const known = Object.keys(body).filter((key) => Object.hasOwn(checks, key))
    if (known.length === 0 || known.some((key) => !checks[key]!(body[key]))) return reply.code(400).send({ error: 'invalid_request' })
    const assignees = body.assigneeIds === undefined ? undefined : await checkedAssignees(ctx, card.board_id, body.assigneeIds, card.id)
    if (assignees === null || isTooLong(body.title)) return reply.code(400).send({ error: 'invalid_request' })
    // { from, note } asks for help; null closes the request.
    const help = body.help as { from?: unknown; note?: unknown } | null | undefined
    const helpNote = asText(help?.note, 300)
    const helper = help ? await checkedAssignees(ctx, card.board_id, [help.from]) : null
    if (help !== undefined && help !== null && (!helpNote || !helper)) return reply.code(400).send({ error: 'invalid_request' })
    // A card number such as "AL-3" puts this card under that one; null takes it out. One level, same board.
    let parentId: string | null | undefined
    if (body.parentId === null) parentId = null
    else if (body.parentId !== undefined) {
      const number = Number(/-(\d{1,9})$/.exec(asText(body.parentId, 40))?.[1])
      const { rows } = await ctx.pool.query<{ id: string }>(
        `SELECT p.id FROM cards p
          WHERE p.number = $1 AND p.board_id = $2 AND p.id <> $3 AND p.parent_id IS NULL AND p.deleted_at IS NULL
            AND NOT EXISTS (SELECT 1 FROM cards k WHERE k.parent_id = $3 AND k.deleted_at IS NULL)`,
        [Number.isInteger(number) ? number : 0, card.board_id, card.id],
      )
      if (!rows[0]) return reply.code(400).send({ error: 'invalid_request' })
      parentId = rows[0].id
    }

    await inTransaction(ctx.pool, async (client) => {
      const sets: string[] = ['updated_at = now()']
      const values: unknown[] = []
      const set = (column: string, value: unknown) => {
        values.push(value)
        sets.push(`${column} = $${values.length}`)
      }
      if (typeof body.title === 'string' && asText(body.title, MAX_CARD_TITLE)) set('title', asText(body.title, MAX_CARD_TITLE))
      if (body.priority === 'Low' || body.priority === 'Medium' || body.priority === 'High') set('priority', body.priority)
      if (body.due === null || isDueDay(body.due)) set('due_date', body.due)
      if (typeof body.reviewNote === 'string') {
        set('review_note', asText(body.reviewNote, 500))
        set('review_note_by', ctx.userId)
      }
      if (typeof body.stopped === 'string') {
        const note = asText(body.stopped, 300)
        set('stopped_note', note)
        set('stopped_by', note ? ctx.userId : null)
        set('stopped_at', note ? new Date() : null)
      }
      if (help !== undefined) {
        set('help_note', help ? helpNote : '')
        set('help_from', help ? helper![0] : null)
        set('help_by', help ? ctx.userId : null)
        set('help_taken', false)
      }
      if (parentId !== undefined) set('parent_id', parentId)
      // Only the person who was asked can say they are helping.
      if (body.helpTaken === true && card.help_from === ctx.userId) set('help_taken', true)
      values.push(card.id)
      await client.query(`UPDATE cards SET ${sets.join(', ')} WHERE id = $${values.length}`, values)

      if (assignees) await setAssignees(client, ctx, card.id, assignees)
      if (Array.isArray(body.labels)) {
        const labels = [...new Set(body.labels.map((label) => asText(label, 40)).filter(Boolean))]
        await setLabels(client, ctx, card.id, labels)
      }
    })
    const changed = Object.keys(body).filter((key) => ['title', 'priority', 'due', 'assigneeIds', 'labels', 'reviewNote', 'stopped', 'help', 'helpTaken', 'parentId'].includes(key))
    const row = (await ctx.pool.query<CardRow>(`${CARD_SELECT} WHERE c.id = $1`, [card.id])).rows[0]!
    const about = { pool: ctx.pool, tenantRef: ctx.tenantRef, boardId: row.board_id, cardId: row.id, actorId: ctx.userId }
    await notify({ ...about, kind: 'assigned', userIds: row.assignee_ids.filter((id) => !card.assignee_ids.includes(id)) })
    if (row.priority === 'High' && card.priority !== 'High') await notify({ ...about, kind: 'highPriority', userIds: row.assignee_ids })
    await noteChanges(ctx, body, card, row)
    if (changed.length) await log(ctx, request, 'card.updated', cardName(ctx, row), `Changed: ${changed.join(', ').replace('assigneeIds', 'assignees').replace('reviewNote', 'note for the reviewer').replace('stopped', 'where work stopped').replace('helpTaken', 'help accepted').replace('help,', 'help request,').replace('parentId', 'parent card')}`)
    return toCard(ctx, row)
  })

  /** Moves a card to a stage of its board. beforeId: the card it goes above (null = the end of the stage). */
  app.post('/api/workspace/cards/:cardId/move', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const stage = await stageOf(ctx, card.board_id, body.stageId)
    if (!stage) return reply.code(400).send({ error: 'invalid_request' })
    const beforeNumber = typeof body.beforeId === 'string' ? Number(/-(\d{1,9})$/.exec(body.beforeId)?.[1]) : NaN

    await inTransaction(ctx.pool, async (client) => {
      const before = Number.isInteger(beforeNumber)
        ? (await client.query<{ id: string }>('SELECT id FROM cards WHERE number = $1 AND column_id = $2', [beforeNumber, stage.id])).rows[0]?.id
        : undefined
      const others = await stageCards(client, stage.id, card.id)
      const index = before ? others.indexOf(before) : -1
      others.splice(index < 0 ? others.length : index, 0, card.id)
      await client.query(
        `UPDATE cards SET column_id = $1, updated_at = now(), closed_at = CASE WHEN $2 THEN coalesce(closed_at, now()) ELSE NULL END WHERE id = $3`,
        [stage.id, stage.kind === 'done', card.id],
      )
      await renumber(client, others)
      if (card.column_id !== stage.id) await renumber(client, await stageCards(client, card.column_id))
    })
    if (card.column_id !== stage.id) {
      const [from, to] = [await stageName(ctx, card.column_id), await stageName(ctx, stage.id)]
      await log(ctx, request, 'card.moved', cardName(ctx, card), `${from} → ${to}`)
      await note(ctx.pool, ctx, card, `moved the card ${from} →`, to)
    }
    return { ok: true }
  })

  /** Workspace Admins only. The card is hidden, not removed, so it can be restored with everything on it. */
  app.post('/api/workspace/cards/:cardId/delete', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    await inTransaction(ctx.pool, async (client) => {
      // Running timers stop, and their time is kept (under a minute adds nothing, a day is the most).
      const saved = await client.query<{ name: string; minutes: number }>(
        `WITH added AS (
           INSERT INTO card_time (tenant_id, card_id, user_id, minutes)
           SELECT tenant_id, card_id, user_id, least(1440, round(extract(epoch FROM now() - started_at) / 60))::int
             FROM card_timer WHERE card_id = $1 AND now() - started_at >= interval '1 minute'
           RETURNING user_id, minutes)
         SELECT u.name, added.minutes FROM added JOIN users u ON u.id = added.user_id`,
        [card.id],
      )
      // In the card's history under the person whose timer it was.
      for (const { name, minutes } of saved.rows) await note(client, ctx, card, 'spent', readable(minutes), name)
      await client.query('DELETE FROM card_timer WHERE card_id = $1', [card.id])
      await client.query('UPDATE cards SET deleted_at = now(), deleted_by = $1 WHERE id = $2', [ctx.userId, card.id])
      await renumber(client, await stageCards(client, card.column_id))
    })
    await note(ctx.pool, ctx, card, 'deleted the card')
    await log(ctx, request, 'card.deleted', cardName(ctx, card), 'Deleted')
    return { ok: true }
  })

  app.get('/api/workspace/boards/:id/deleted-cards', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const { id } = request.params as { id: string }
    if (!isUuid(id)) return notFound(reply)
    const { rows } = await ctx.pool.query<{ number: number; title: string; at: Date; by: string | null }>(
      `SELECT c.number, c.title, c.deleted_at AS at, u.name AS "by"
         FROM cards c LEFT JOIN users u ON u.id = c.deleted_by
        WHERE c.board_id = $1 AND c.deleted_at IS NOT NULL ORDER BY c.deleted_at DESC`,
      [id],
    )
    return rows.map(({ number, ...card }) => ({ ...card, id: `${ctx.prefix}-${number}` }))
  })

  /** Back to the end of the stage it was in. */
  app.post('/api/workspace/cards/:cardId/restore', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const number = Number(/-(\d{1,9})$/.exec((request.params as { cardId: string }).cardId)?.[1])
    const { rows } = await ctx.pool.query<{ id: string; board_id: string; number: number; title: string }>(
      `UPDATE cards SET deleted_at = NULL, deleted_by = NULL, updated_at = now(),
              position = coalesce((SELECT max(k.position) + 1 FROM cards k WHERE k.column_id = cards.column_id AND k.deleted_at IS NULL), 0)
        WHERE number = $1 AND deleted_at IS NOT NULL RETURNING id, board_id, number, title`,
      [Number.isInteger(number) ? number : 0],
    )
    if (!rows[0]) return notFound(reply)
    // Family links are kept through a delete. One that would now make two levels is dropped.
    await ctx.pool.query(
      `UPDATE cards c SET parent_id = NULL
        WHERE (c.id = $1 OR c.parent_id = $1) AND c.parent_id IS NOT NULL
          AND (EXISTS (SELECT 1 FROM cards p WHERE p.id = c.parent_id AND p.parent_id IS NOT NULL)
            OR EXISTS (SELECT 1 FROM cards k WHERE k.parent_id = c.id AND k.deleted_at IS NULL))`,
      [rows[0].id],
    )
    await note(ctx.pool, ctx, rows[0], 'restored the card')
    await log(ctx, request, 'card.restored', cardName(ctx, rows[0]), 'Restored')
    return { ok: true }
  })

  /** Moves a card to a stage of another board (Workspace Admins). People without access there are taken off the card. */
  app.post('/api/workspace/cards/:cardId/move-board', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const card = await findCard(ctx, (request.params as { cardId: string }).cardId, reply)
    if (!card) return
    const body = (request.body ?? {}) as Record<string, unknown>
    const target = isUuid(body.boardId) ? (await visibleBoards(ctx, body.boardId))[0] : undefined
    const stage = target && (await stageOf(ctx, target.id, body.stageId))
    if (!target || !stage || target.id === card.board_id) return reply.code(400).send({ error: 'invalid_request' })

    await inTransaction(ctx.pool, async (client) => {
      const admins = (await client.query<{ user_id: string }>("SELECT user_id FROM tenant_memberships WHERE tenant_role = 'ADMIN'")).rows.map((row) => row.user_id)
      const allowed = new Set([...admins, ...target.member_ids])
      await client.query('DELETE FROM card_assignees WHERE card_id = $1 AND NOT (user_id = ANY($2::uuid[]))', [card.id, [...allowed]])
      await client.query('UPDATE cards SET parent_id = NULL WHERE id = $1 OR parent_id = $1', [card.id])
      await client.query(
        `UPDATE cards SET board_id = $1, column_id = $2, updated_at = now(),
                position = coalesce((SELECT max(position) + 1 FROM cards WHERE column_id = $2), 0),
                closed_at = CASE WHEN $3 THEN coalesce(closed_at, now()) ELSE NULL END
          WHERE id = $4`,
        [target.id, stage.id, stage.kind === 'done', card.id],
      )
      await renumber(client, await stageCards(client, card.column_id))
    })
    const fromBoard = (await ctx.pool.query<{ title: string }>('SELECT title FROM boards WHERE id = $1', [card.board_id])).rows[0]?.title ?? ''
    await note(ctx.pool, ctx, { id: card.id, board_id: target.id }, `moved the card from ${fromBoard} to`, `${target.title} · ${await stageName(ctx, stage.id)}`)
    await log(ctx, request, 'card.moved_board', cardName(ctx, card), `Moved to ${target.title} · ${await stageName(ctx, stage.id)}`)
    return { ok: true }
  })
}
