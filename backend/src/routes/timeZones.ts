import type { FastifyInstance } from 'fastify'
import { audit } from '../audit.js'
import { forbid, requireTenant } from './workspace.js'

/** Empty (nothing chosen) or a time zone this server knows, such as Asia/Kolkata. */
function isZone(value: unknown): value is string {
  if (value === '') return true
  if (typeof value !== 'string' || value.length > 64) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export async function timeZoneRoutes(app: FastifyInstance) {
  /** The signed-in person's own choice and the workspace's. */
  app.get('/api/workspace/time-zone', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { rows } = await ctx.pool.query<{ own: string; workspace: string; email: string }>(
      `SELECT u.time_zone AS own, t.workspace_time_zone AS workspace, u.email
         FROM users u, tenants t WHERE u.id = $1 AND t.id = $2`,
      [ctx.userId, ctx.tenantId],
    )
    return rows[0] ?? reply.code(404).send({ error: 'not_found' })
  })

  /** { own } for oneself, { workspace } for everyone (Workspace Admins). */
  app.patch('/api/workspace/time-zone', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { own, workspace } = (request.body ?? {}) as Record<string, unknown>
    if ((own !== undefined && !isZone(own)) || (workspace !== undefined && !isZone(workspace))) {
      return reply.code(400).send({ error: 'invalid_request' })
    }
    if (workspace !== undefined && !ctx.isAdmin) return forbid(reply)
    const who = { userId: ctx.userId, tenantId: ctx.tenantId }

    if (own !== undefined) {
      await ctx.pool.query('UPDATE users SET time_zone = $1 WHERE id = $2', [own, ctx.userId])
      await audit(ctx.pool, request, { ...who, action: 'account.time_zone_changed', target: 'Own account', change: own || 'Workspace default' })
    }
    if (workspace !== undefined) {
      await ctx.pool.query('UPDATE tenants SET workspace_time_zone = $1 WHERE id = $2', [workspace, ctx.tenantId])
      await audit(ctx.pool, request, { ...who, action: 'workspace.time_zone_changed', target: 'Workspace', change: workspace || 'Platform default' })
    }
    return { ok: true }
  })
}
