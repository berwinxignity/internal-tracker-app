import type { FastifyInstance } from 'fastify'
import { AUDIT_ACTIONS } from '../audit.js'
import { workspaceNameOf } from '../auth/sessions.js'
import { forbid, requireTenant } from './workspace.js'

interface Row {
  id: string
  at: Date
  action: string
  detail: { target?: string; change?: string; ip?: string; userAgent?: string; role?: string } | null
  name: string | null
  email: string | null
  hash: string
}

const NONE = '—'

export async function activityRoutes(app: FastifyInstance) {
  /** The newest 1000 events of the workspace. Workspace Admins only. */
  app.get('/api/workspace/activity', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    if (!ctx.isAdmin) return forbid(reply)
    const { rows } = await ctx.pool.query<Row>(
      `SELECT l.id, l.at, l.action, l.detail, l.hash, u.name, u.email
         FROM audit_log l LEFT JOIN users u ON u.id = l.actor_user_id
        WHERE l.tenant_id = $1
        ORDER BY l.at DESC, l.id DESC LIMIT 1000`,
      [ctx.tenantId],
    )
    const workspace = await workspaceNameOf(ctx.tenantRef)
    return rows.map((row) => {
      const known = AUDIT_ACTIONS[row.action]
      return {
        seq: Number(row.id),
        time: row.at.getTime(),
        hash: row.hash,
        id: row.action,
        name: known?.name ?? row.action,
        category: known?.category ?? 'People',
        actor: row.name ?? NONE,
        email: row.email ?? NONE,
        workspace,
        target: row.detail?.target || NONE,
        change: row.detail?.change || NONE,
        ip: row.detail?.ip || NONE,
        userAgent: row.detail?.userAgent || NONE,
      }
    })
  })
}
