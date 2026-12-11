import cors from '@fastify/cors'
import Fastify from 'fastify'
import { config } from './config.js'
import { adminPool, closeAllPools } from './db/pools.js'

const app = Fastify({ logger: true })

await app.register(cors, { origin: config.corsOrigin })

// Quick check that the server is up and can reach the admin database.
app.get('/api/health', async (_request, reply) => {
  try {
    await adminPool.query('SELECT 1')
    return { ok: true, database: 'connected' }
  } catch {
    return reply.code(503).send({ ok: false, database: 'unreachable' })
  }
})

const stop = async () => {
  await app.close()
  await closeAllPools()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

await app.listen({ port: config.port, host: '127.0.0.1' })
