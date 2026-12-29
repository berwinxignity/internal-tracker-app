// The live server also serves the built front end, so one program and one address are enough.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import type { FastifyInstance } from 'fastify'
// The same headers `npm run preview` sends: kept in one place.
import { pageSecurityHeaders } from '../../frontend/securityHeaders.js'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
}

/** Read once at start, by exact address: no request can reach a file outside the folder. */
function readAll(dir: string, prefix = ''): Map<string, Buffer> {
  const files = new Map<string, Buffer>()
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) for (const [url, body] of readAll(path, `${prefix}/${name}`)) files.set(url, body)
    else files.set(`${prefix}/${name}`, readFileSync(path))
  }
  return files
}

export function serveWeb(app: FastifyInstance, dir: string) {
  const files = readAll(dir)
  const page = files.get('/index.html')
  if (!page) throw new Error(`No built front end in ${dir}. Run "npm run build" in the frontend folder first.`)

  app.get('/*', async (request, reply) => {
    const path = request.url.split('?')[0]!
    const file = files.get(path)
    if (!file && (path.startsWith('/api/') || path.startsWith('/assets/'))) return reply.code(404).send({ error: 'not_found' })
    reply.headers(pageSecurityHeaders)
    // Built files carry their content in their name; the page itself must always be asked for again.
    reply.header('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
    // Any other address is a page of the app.
    return reply.type(file ? (TYPES[extname(path)] ?? 'application/octet-stream') : TYPES['.html']!).send(file ?? page)
  })
}
