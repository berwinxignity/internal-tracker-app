// What happens by itself, checked every hour in every active workspace: leave starting and ending, "due soon" and
// "overdue" notices, and each board's "remind assignees after N days without activity" rule.
import type pg from 'pg'
import { notifyAdmins } from './adminNotify.js'
import { adminPool, tenantPool } from './db/pools.js'
import { loadWorkspaceFacts } from './db/workspaces.js'
import { applyLeave, TODAY } from './leave.js'
import { notify, type Kind } from './notify.js'

const EVERY_MS = 60 * 60 * 1000

/** Cards whose assignee was not yet told about this due date. */
async function dueNotices(pool: pg.Pool, tenantRef: number, kind: Kind, when: string) {
  const { rows } = await pool.query<{ card_id: string; board_id: string; user_id: string }>(
    `SELECT c.id AS card_id, c.board_id, a.user_id
       FROM cards c
       JOIN boards b ON b.id = c.board_id AND b.state = 'active'
       JOIN board_columns s ON s.id = c.column_id AND s.kind <> 'done'
       JOIN card_assignees a ON a.card_id = c.id
      WHERE c.deleted_at IS NULL AND c.due_date ${when}
        AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.card_id = c.id AND n.user_id = a.user_id AND n.kind = $1
                          AND n.at > c.due_date - interval '2 days')`,
    [kind],
  )
  for (const row of rows) await notify({ pool, tenantRef, userIds: [row.user_id], kind, boardId: row.board_id, cardId: row.card_id })
}

async function ruleReminders(pool: pg.Pool, tenantRef: number) {
  const { rows } = await pool.query<{ card_id: string; board_id: string; users: string[]; names: string[] }>(
    `SELECT c.id AS card_id, c.board_id, array_agg(u.id) AS users, array_agg(u.name) AS names
       FROM cards c
       JOIN boards b ON b.id = c.board_id AND b.state = 'active' AND b.reminder_days > 0
       JOIN board_columns s ON s.id = c.column_id AND s.kind <> 'done'
       JOIN card_assignees a ON a.card_id = c.id
       JOIN users u ON u.id = a.user_id
      WHERE c.deleted_at IS NULL AND greatest(c.updated_at, c.created_at, coalesce((SELECT max(at) FROM activity x WHERE x.card_id = c.id), c.created_at))
              < now() - make_interval(days => b.reminder_days)
        AND NOT EXISTS (SELECT 1 FROM card_reminders r WHERE r.card_id = c.id AND r.at > now() - make_interval(days => b.reminder_days))
      GROUP BY c.id, c.board_id`,
  )
  for (const row of rows) {
    await pool.query('INSERT INTO card_reminders (card_id, sent_to) VALUES ($1, $2)', [row.card_id, row.names])
    await notify({ pool, tenantRef, userIds: row.users, kind: 'reminder', boardId: row.board_id, cardId: row.card_id })
  }
}

/** A first admin's link that ran out: the Platform Admins are told once. */
async function expiredInvitations() {
  for (const { slug, name, status, invitation } of await loadWorkspaceFacts()) {
    if (status !== 'Pending' || invitation?.state !== 'Expired') continue
    const told = await adminPool.query(`SELECT 1 FROM admin_notifications WHERE kind = 'expired' AND workspace_id = $1 AND at > $2 LIMIT 1`, [slug, invitation.expiresAt])
    if (told.rowCount) continue
    await notifyAdmins({ kind: 'expired', title: 'Invitation expired', body: `The invitation to ${invitation.email} for ${name} expired before it was accepted.`, workspaceId: slug })
  }
}

async function pass() {
  await expiredInvitations()
  const { rows } = await adminPool.query<{ db_name: string; public_ref: string }>('SELECT db_name, public_ref FROM tenants WHERE db_ready AND suspended_at IS NULL')
  for (const { db_name, public_ref } of rows) {
    try {
      const pool = tenantPool(db_name)
      const tenantRef = Number(public_ref)
      await applyLeave(pool, tenantRef)
      await dueNotices(pool, tenantRef, 'dueSoon', `= ${TODAY} + 1`)
      await dueNotices(pool, tenantRef, 'overdue', `< ${TODAY} AND c.due_date >= ${TODAY} - 7`)
      await ruleReminders(pool, tenantRef)
    } catch (error) {
      console.error(`Hourly jobs of ${db_name}:`, (error as Error).message)
    }
  }
}

export function startHourlyJobs(): () => void {
  const run = () => void pass().catch((error: unknown) => console.error('Hourly jobs:', (error as Error).message))
  const timer = setInterval(run, EVERY_MS)
  run()
  return () => clearInterval(timer)
}
