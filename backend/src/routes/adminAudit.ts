import type { FastifyInstance } from 'fastify'
import { ADMIN_ACTIONS, adminAudit } from '../adminAudit.js'
import { AUDIT_ACTIONS } from '../audit.js'
import { lastAuditCheck } from '../auditCheck.js'
import { adminPool, tenantPool } from '../db/pools.js'
import { requirePlatformAdmin } from './admin.js'

const LIMIT = 5000
const NONE = '—'
const PLATFORM_WIDE = 'Platform-wide'

interface Row {
  at: Date
  action: string
  detail: { target?: string; change?: string; ip?: string; userAgent?: string; email?: string; reason?: string } | null
  name: string | null
  email: string | null
  hash: string
}

function toEvent(row: Row, workspace: string, known: { name: string; category: string } | undefined) {
  // Older records kept an email or a reason instead of target and change.
  return {
    time: row.at.getTime(),
    hash: row.hash,
    id: row.action,
    name: known?.name ?? row.action,
    category: known?.category ?? 'Platform',
    actor: row.name ?? 'System',
    email: row.email ?? NONE,
    workspace,
    target: row.detail?.target || row.detail?.email || (workspace === PLATFORM_WIDE ? NONE : workspace),
    change: row.detail?.change || row.detail?.reason || NONE,
    ip: row.detail?.ip || NONE,
    userAgent: row.detail?.userAgent || NONE,
  }
}

export async function adminAuditRoutes(app: FastifyInstance) {
  /** Platform actions and every client's activity together, newest first (requirements 2.4). */
  app.get('/api/admin/audit', async (request, reply) => {
    if (!(await requirePlatformAdmin(request, reply))) return

    const platform = await adminPool.query<Row & { tenant_name: string | null }>(
      `SELECT l.at, l.action, l.detail, l.hash, a.name, a.email, t.name AS tenant_name
         FROM audit_log l
         LEFT JOIN platform_admins a ON a.id = l.admin_id
         LEFT JOIN tenants t ON t.id = l.tenant_id
        ORDER BY l.at DESC, l.chain DESC LIMIT $1`,
      [LIMIT],
    )
    const events = platform.rows.map((row) => toEvent(row, row.tenant_name ?? PLATFORM_WIDE, ADMIN_ACTIONS[row.action]))

    const { rows: clients } = await adminPool.query<{ name: string; db_name: string }>('SELECT name, db_name FROM tenants WHERE db_ready')
    const perClient = await Promise.all(
      clients.map(async ({ name, db_name }) => {
        const { rows } = await tenantPool(db_name).query<Row>(
          `SELECT l.at, l.action, l.detail, l.hash, u.name, u.email
             FROM audit_log l LEFT JOIN users u ON u.id = l.actor_user_id
            ORDER BY l.at DESC, l.chain DESC LIMIT $1`,
          [LIMIT],
        )
        return rows.map((row) => ({ ...toEvent(row, name, AUDIT_ACTIONS[row.action]), target: row.detail?.target || NONE }))
      }),
    )

    const all = [...events, ...perClient.flat()].sort((a, b) => b.time - a.time).slice(0, LIMIT)
    const check = await lastAuditCheck()
    return {
      // The record number: it only has to be different for each record on this screen.
      events: all.map((event, index) => ({ seq: all.length - index, ...event })),
      check: check ? { time: check.at.getTime(), ok: check.ok } : null,
    }
  })

  /** A CSV export is itself recorded (requirements 2.4). The file is made in the browser. */
  app.post('/api/admin/audit/exported', async (request, reply) => {
    const admin = await requirePlatformAdmin(request, reply)
    if (!admin) return
    const count = Number((request.body as { count?: unknown } | undefined)?.count)
    await adminAudit(request, { adminId: admin.id, action: 'audit.exported', change: Number.isInteger(count) ? `${count} records` : '' })
    return { ok: true }
  })
}
