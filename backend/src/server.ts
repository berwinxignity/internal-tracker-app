import { notifyLockout } from './adminNotify.js'
import { setLockListener } from './auth/attempts.js'
import { isIP } from 'node:net'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import Fastify from 'fastify'
import { config, requireSessionSecret } from './config.js'
import { isCrossSite } from './csrf.js'
import { createRateLimit, isLimitedPath } from './auth/rateLimit.js'
import { adminPool, closeAllPools } from './db/pools.js'
import { activityRoutes } from './routes/activity.js'
import { timeZoneRoutes } from './routes/timeZones.js'
import { adminRoutes } from './routes/admin.js'
import { adminAuditRoutes } from './routes/adminAudit.js'
import { adminUserRoutes } from './routes/adminUsers.js'
import { startAuditChecks } from './auditCheck.js'
import { authRoutes } from './routes/auth.js'
import { invitationRoutes } from './routes/invitations.js'
import { cardFileRoutes } from './routes/cardFiles.js'
import { cardTimeRoutes } from './routes/cardTime.js'
import { detailsRoutes } from './routes/details.js'
import { personalRoutes } from './routes/personal.js'
import { granolaRoutes } from './routes/granola.js'
import { granolaWebhookRoutes, meetingTicketRoutes } from './routes/meetingTickets.js'
import { startMeetingWorker } from './meetingWorker.js'
import { welcomeRoutes } from './routes/welcome.js'
import { startHourlyJobs } from './jobs.js'
import { accountRoutes } from './routes/account.js'
import { adminAccountRoutes } from './routes/adminAccount.js'
import { leaveRoutes } from './routes/leave.js'
import { peopleRoutes } from './routes/people.js'
import { profileRoutes } from './routes/profile.js'
import { isAiReady } from './extract.js'
import { workspaceRoutes } from './routes/workspace.js'
import { apiSecurityHeaders } from './securityHeaders.js'
import { serveWeb } from './web.js'

requireSessionSecret()

// Links in emails are secrets, so they are left out of the server log.
const hidden = (url: string) => url.replace(/(\/(reset|invite|invitations)\/)[^/?]+/, '$1…')
const app = Fastify({
  logger: { serializers: { req: (request) => ({ method: request.method, url: hidden(request.url), remoteAddress: request.ip }) } },
  trustProxy: config.trustProxy && '127.0.0.1',
})

// credentials: true lets the browser send the sign-in cookie to the API.
await app.register(cors, { origin: config.isProduction ? false : config.corsOrigin, credentials: true })
await app.register(cookie)

// Before anything reads request.ip: the sign-in limit and the logs need the visitor, not the proxy.
if (config.clientIpHeader) {
  app.addHook('onRequest', async (request) => {
    const value = request.headers[config.clientIpHeader]
    // CloudFront-Viewer-Address ends in the visitor's port ("203.0.113.9:52814"); the others give the address alone.
    const address = config.clientIpHeader === 'cloudfront-viewer-address' && typeof value === 'string' ? value.replace(/:\d+$/, '') : value
    if (typeof address === 'string' && isIP(address)) Object.defineProperty(request, 'ip', { value: address })
  })
}

// A change must come from our own pages, and sign-in routes cannot be tried without end from one address.
const allowRequest = createRateLimit()
app.addHook('onRequest', async (request, reply) => {
  const path = request.url.split('?')[0]!
  if (isCrossSite(request.method, path, request.headers)) return reply.code(403).send({ error: 'forbidden' })
  if (isLimitedPath(path) && !allowRequest(request.ip)) return reply.code(429).send({ error: 'locked', message: 'Too many tries. Try again in 15 minutes.' })
})

// A route that sets one of these itself keeps its own value.
const securityHeaders = Object.entries(apiSecurityHeaders(config.cookieSecure))
app.addHook('onSend', async (_request, reply, payload) => {
  for (const [name, value] of securityHeaders) if (!reply.hasHeader(name)) reply.header(name, value)
  return payload
})

// Never send internal messages (table names, SQL errors) to the browser; they go to the server log only.
app.setErrorHandler((error, request, reply) => {
  const status = (error as { statusCode?: number }).statusCode ?? 500
  if (status >= 500) request.log.error(error)
  return reply.code(status).send({ error: status >= 500 ? 'server_error' : 'invalid_request' })
})

// Quick check that the server is up and can reach the admin database.
app.get('/api/health', async (_request, reply) => {
  try {
    await adminPool.query('SELECT 1')
    return { ok: true, database: 'connected' }
  } catch {
    return reply.code(503).send({ ok: false, database: 'unreachable' })
  }
})

await app.register(authRoutes)
await app.register(adminRoutes)
await app.register(adminAuditRoutes)
await app.register(adminUserRoutes)
await app.register(invitationRoutes)
await app.register(workspaceRoutes)
await app.register(peopleRoutes)
await app.register(leaveRoutes)
await app.register(accountRoutes)
await app.register(adminAccountRoutes)
await app.register(detailsRoutes)
await app.register(personalRoutes)
await app.register(cardTimeRoutes)
await app.register(cardFileRoutes)
await app.register(activityRoutes)
await app.register(granolaRoutes)
await app.register(meetingTicketRoutes)
await app.register(granolaWebhookRoutes)
await app.register(timeZoneRoutes)
await app.register(welcomeRoutes)
await app.register(profileRoutes)
if (config.isProduction) serveWeb(app, config.webDir)

const stopMeetingWorker = await startMeetingWorker()
const stopAuditChecks = startAuditChecks(app.log)
const stopHourlyJobs = startHourlyJobs()

const stop = async () => {
  stopMeetingWorker()
  stopAuditChecks()
  stopHourlyJobs()
  await app.close()
  await closeAllPools()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

setLockListener((key) => void notifyLockout(key))
await app.listen({ port: config.port, host: config.host })
// So that the first person to open Integrations does not wait for this.
void isAiReady()
