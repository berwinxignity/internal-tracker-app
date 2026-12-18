import type { FastifyInstance } from 'fastify'
import { requireTenant } from './workspace.js'

/** The welcome guide shown on a person's first sign-in: whether they have seen it, and "they have now". */
export async function welcomeRoutes(app: FastifyInstance) {
  app.get('/api/workspace/welcome', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    const { rows } = await ctx.pool.query<{ seen: boolean }>('SELECT welcome_seen_at IS NOT NULL AS seen FROM users WHERE id = $1', [ctx.userId])
    return { seen: rows[0]?.seen ?? true }
  })

  app.post('/api/workspace/welcome', async (request, reply) => {
    const ctx = await requireTenant(request, reply)
    if (!ctx) return
    await ctx.pool.query('UPDATE users SET welcome_seen_at = coalesce(welcome_seen_at, now()) WHERE id = $1', [ctx.userId])
    return { ok: true }
  })
}
