// Handing cards over while someone is away, and giving them back afterwards (requirements 3.9).
import type pg from 'pg'
import { notify } from './notify.js'

export interface Handover {
  cardId: string
  toId: string
  /** The stand-in was already assigned, so keeps the card when it is given back. */
  wasAssigned: boolean
}

interface LeaveRow {
  user_id: string
  name: string
  plan: Record<string, string>
  handovers: Handover[]
  give_back: boolean
  has_started: boolean
  has_ended: boolean
}

/** "Today" is the day in the workspace's time zone. */
export const TODAY = `(now() AT TIME ZONE coalesce(nullif((SELECT workspace_time_zone FROM tenants LIMIT 1), ''), 'Asia/Singapore'))::date`

/** An open card (not in Done) that the person is assigned to. */
async function openCard(pool: pg.Pool, cardId: string, userId: string) {
  const { rows } = await pool.query<{ id: string; tenant_id: string; board_id: string; assignees: string[] }>(
    `SELECT c.id, c.tenant_id, c.board_id, coalesce((SELECT array_agg(a.user_id) FROM card_assignees a WHERE a.card_id = c.id), '{}') AS assignees
       FROM cards c JOIN board_columns s ON s.id = c.column_id
      WHERE c.id = $1 AND s.kind <> 'done' AND c.deleted_at IS NULL`,
    [cardId],
  )
  const card = rows[0]
  return card?.assignees.includes(userId) ? card : undefined
}

async function canOpen(pool: pg.Pool, boardId: string, userId: string) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM tenant_memberships m WHERE m.user_id = $2 AND m.status = 'active'
        AND (m.tenant_role = 'ADMIN' OR EXISTS (SELECT 1 FROM board_memberships b WHERE b.board_id = $1 AND b.user_id = $2))`,
    [boardId, userId],
  )
  return Boolean(rowCount)
}

const addAssignee = (pool: pg.Pool, tenantId: string, cardId: string, userId: string) =>
  pool.query('INSERT INTO card_assignees (tenant_id, card_id, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [tenantId, cardId, userId])

const removeAssignee = (pool: pg.Pool, cardId: string, userId: string) =>
  pool.query('DELETE FROM card_assignees WHERE card_id = $1 AND user_id = $2', [cardId, userId])

const addActivity = (pool: pg.Pool, card: { id: string; tenant_id: string; board_id: string }, who: string, action: string, result: string) =>
  pool.query(`INSERT INTO activity (tenant_id, card_id, board_id, kind, detail) VALUES ($1, $2, $3, 'entry', $4)`, [
    card.tenant_id, card.id, card.board_id, JSON.stringify({ who, action, result }),
  ])

const nameOf = async (pool: pg.Pool, userId: string) =>
  (await pool.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [userId])).rows[0]?.name ?? ''

export async function giveBack(pool: pg.Pool, tenantRef: number, userId: string, handover: Handover) {
  const card = await openCard(pool, handover.cardId, handover.toId)
  if (!card || !(await canOpen(pool, card.board_id, userId))) return
  await addAssignee(pool, card.tenant_id, card.id, userId)
  if (!handover.wasAssigned) await removeAssignee(pool, card.id, handover.toId)
  await addActivity(pool, card, 'Leave', 'gave the card back to', await nameOf(pool, userId))
  await notify({ pool, tenantRef, userIds: [userId], kind: 'givenBack', boardId: card.board_id, cardId: card.id })
}

async function handOver(pool: pg.Pool, tenantRef: number, leave: LeaveRow, cardId: string, toId: string): Promise<Handover | undefined> {
  const card = await openCard(pool, cardId, leave.user_id)
  if (!card || !(await canOpen(pool, card.board_id, toId))) return undefined
  const wasAssigned = card.assignees.includes(toId)
  await addAssignee(pool, card.tenant_id, card.id, toId)
  await removeAssignee(pool, card.id, leave.user_id)
  await addActivity(pool, card, leave.name, 'is away. The card was handed over to', await nameOf(pool, toId))
  await notify({ pool, tenantRef, userIds: [toId], kind: 'handedOver', boardId: card.board_id, cardId: card.id })
  return { cardId, toId, wasAssigned }
}

/**
 * Brings the cards in line with the leave: hands over what has started, gives back what has ended.
 * Run after a change and every hour, and safe to run again.
 */
export async function applyLeave(pool: pg.Pool, tenantRef: number): Promise<void> {
  const { rows } = await pool.query<LeaveRow>(
    `SELECT l.user_id, u.name, l.plan, l.handovers, l.give_back,
            l.start_day <= ${TODAY} AS has_started, l.end_day < ${TODAY} AS has_ended
       FROM member_leave l JOIN users u ON u.id = l.user_id`,
  )
  for (const leave of rows) {
    if (leave.has_ended) {
      if (leave.give_back) for (const handover of leave.handovers) await giveBack(pool, tenantRef, leave.user_id, handover)
      await pool.query('DELETE FROM member_leave WHERE user_id = $1', [leave.user_id])
      continue
    }
    if (!leave.has_started) continue
    const done = new Set(leave.handovers.map((item) => item.cardId))
    const added: Handover[] = []
    for (const [cardId, toId] of Object.entries(leave.plan)) {
      if (done.has(cardId)) continue
      const handover = await handOver(pool, tenantRef, leave, cardId, toId)
      if (handover) added.push(handover)
    }
    if (added.length) await pool.query('UPDATE member_leave SET handovers = handovers || $2::jsonb WHERE user_id = $1', [leave.user_id, JSON.stringify(added)])
  }
}
