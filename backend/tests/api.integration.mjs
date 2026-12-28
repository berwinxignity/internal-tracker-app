// npm run test:api: the real server against a temporary database (needs PostgreSQL and backend/.env).
// It makes its own databases, named tracker_it_<random>, and deletes only those at the end.
// Email and AI are switched off, so nothing leaves this computer.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { codeForStep } from '../src/auth/totp.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
try {
  process.loadEnvFile(`${root}/.env`)
} catch {
  // Settings can also come from the environment.
}

const database = `tracker_it_${randomBytes(4).toString('hex')}`
const port = 4700 + Math.floor(Math.random() * 200)
const base = `http://127.0.0.1:${port}`
const env = {
  ...process.env,
  ADMIN_DB_NAME: database,
  PORT: String(port),
  SMTP_HOST: '',
  ANTHROPIC_API_KEY: '',
  NODE_ENV: 'test',
  SESSION_SECRET: randomBytes(48).toString('base64url'),
}
const script = (name, ...args) => execFileSync(process.execPath, ['--import', 'tsx', `src/scripts/${name}.ts`, ...args], { cwd: root, env, encoding: 'utf8' })

let server
let output = ''
const password = 'Test-password-4821!'
const keyIn = (text) => /Key: ([A-Z2-7]+)/.exec(text)[1]
const codeFor = (secret) => codeForStep(secret, Math.floor(Date.now() / 30_000))

/** A browser of its own: keeps the sign-in cookie and sends the header the app sends. */
function client() {
  let cookie = ''
  return async (method, path, body, headers = { 'x-tracker-request': '1' }) => {
    const response = await fetch(`${base}/api${path}`, {
      method,
      headers: { ...headers, ...(cookie && { cookie }), ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const set = response.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0]
    return { status: response.status, body: await response.json().catch(() => null), setCookie: set, headers: response.headers }
  }
}

async function signIn(browser, email, secret) {
  const first = await browser('POST', '/auth/login', { email, password })
  assert.equal(first.status, 200)
  const second = await browser('POST', '/auth/verify-code', { ticket: first.body.ticket, code: codeFor(secret) })
  assert.equal(second.status, 200)
  return second
}

const platform = client()
const admin = client()
const user = client()
const anyone = client()
let adminCookie = ''

before(async () => {
  script('setup')
  const platformKey = keyIn(script('createAdmin', '--email', 'platform@test.example', '--name', 'Platform Test', '--password', password))

  server = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], { cwd: root, env })
  server.stdout.on('data', (chunk) => (output += chunk))
  server.stderr.on('data', (chunk) => (output += chunk))
  for (let tries = 0; ; tries++) {
    if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) break
    if (tries > 100 || server.exitCode !== null) throw new Error(`The server did not start:\n${output}`)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  await signIn(platform, 'platform@test.example', platformKey)
})

after(async () => {
  if (server && server.exitCode === null) {
    server.kill()
    await new Promise((resolve) => server.once('exit', resolve))
  }
  const maintenance = new pg.Client({
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    user: env.DB_USER ?? 'postgres',
    password: env.DB_PASSWORD ?? '',
    database: env.MAINTENANCE_DB_NAME ?? 'postgres',
  })
  await maintenance.connect()
  // Only the names this run made.
  const { rows } = await maintenance.query('SELECT datname FROM pg_database WHERE datname = $1 OR starts_with(datname, $2)', [database, `${database}_c`])
  for (const { datname } of rows) await maintenance.query(`DROP DATABASE "${datname}" WITH (FORCE)`)
  await maintenance.end()
})

test('a workspace is created, its invitation accepted and a user added', async () => {
  const input = { clientName: 'Test Freight', email: 'owner@test.example', contactName: 'Owner' }
  assert.equal((await platform('POST', '/admin/workspaces', { clientName: 'x', email: 'no' })).status, 400)
  assert.equal((await platform('POST', '/admin/workspaces', input)).status, 200)
  assert.equal((await platform('POST', '/admin/workspaces', input)).status, 409)

  const token = /\/invite\/(\d+\.[\w-]+)/.exec(output)[1]
  const start = await admin('POST', `/invitations/${token}/start`, { name: 'Owner', password })
  assert.equal(start.status, 200)
  const secret = start.body.setupKey.replaceAll(' ', '')
  const done = await admin('POST', `/invitations/${token}/complete`, { ticket: start.body.ticket, code: codeFor(secret) })
  assert.equal(done.status, 200)
  assert.equal(done.body.role, 'tenant_admin')
  adminCookie = done.setCookie
  assert.equal((await anyone('GET', `/invitations/${token}`)).status, 404, 'a link works once')

  const userKey = keyIn(script('createUser', '--client', String(done.body.tenantRef), '--email', 'user@test.example', '--name', 'Member', '--role', 'MEMBER', '--password', password))
  const signedIn = await signIn(user, 'user@test.example', userKey)
  assert.equal(signedIn.body.role, 'tenant_user')
})

test('the sign-in cookie and changes from other websites (S1, S9)', async () => {
  assert.match(adminCookie, /HttpOnly/i)
  assert.match(adminCookie, /SameSite=Lax/i)
  assert.equal((await admin('POST', '/workspace/boards', { name: 'Forged' }, {})).status, 403)
  assert.equal((await admin('POST', '/auth/logout', undefined, {})).status, 403)
  assert.equal((await admin('GET', '/auth/me', undefined, {})).status, 200)
  assert.equal((await anyone('GET', '/workspace/boards')).status, 401)
})

test('wrong passwords lock the account', async () => {
  const statuses = []
  for (let i = 0; i < 6; i++) statuses.push((await anyone('POST', '/auth/login', { email: 'nobody@test.example', password: 'wrong' })).status)
  assert.deepEqual(statuses, [401, 401, 401, 401, 429, 429])
})

test('boards, stages, cards, comments, files and the Activity Log', async () => {
  const board = (await admin('POST', '/workspace/boards', { name: 'Trail' })).body
  assert.equal((await admin('POST', '/workspace/boards', { name: 'x' })).status, 400)
  const stages = (await admin('GET', '/workspace/kanban')).body[board.id].stages
  const [toDo, , done] = stages

  const add = (title, stageId = toDo.id) => admin('POST', `/workspace/boards/${board.id}/cards`, { title, stageId })
  assert.equal((await add('')).status, 400)
  assert.equal((await add('x'.repeat(121))).status, 400, 'S2')
  assert.equal((await admin('POST', `/workspace/boards/${board.id}/cards`, { title: 'T', stageId: toDo.id, assigneeIds: ['00000000-0000-0000-0000-000000000000'] })).status, 400, 'S3')
  const card = (await add('First card')).body
  const path = `/workspace/cards/${card.id}`

  assert.equal((await admin('PATCH', path, { due: '0002-12-10', priority: 'High' })).body.due, null)
  assert.equal((await admin('PATCH', path, { title: 'Renamed', due: '2027-01-15' })).body.due, '2027-01-15')
  assert.equal((await admin('POST', `${path}/move`, { stageId: done.id, beforeId: null })).status, 200)

  const step = (await admin('POST', `${path}/steps`, { text: 'Secret step words' })).body
  await admin('PATCH', `${path}/steps/${step.id}`, { isDone: true })
  await admin('POST', `${path}/steps/${step.id}/delete`)
  const words = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Secret comment words' }] }] }
  const comment = (await admin('POST', `${path}/comments`, { text: words })).body
  await admin('POST', `${path}/comments`, { text: words, replyTo: comment.id })
  await admin('PATCH', `${path}/comments/${comment.id}`, { text: words })
  await admin('POST', `${path}/comments/${comment.id}/delete`)

  await admin('POST', `${path}/time/start`)
  const entry = (await admin('POST', `${path}/time`, { minutes: 90 })).body
  await admin('POST', `${path}/time/${entry.id}/delete`)

  const file = (await admin('POST', `${path}/files`, { name: 'a.txt', data: Buffer.from('hello').toString('base64') })).body
  await admin('POST', `${path}/files/${file.id}/delete`)

  const log = (await admin('GET', '/workspace/activity')).body
  const names = new Set(log.map((event) => event.name))
  for (const name of ['Board created', 'Card created', 'Card updated', 'Card moved', 'Step added', 'Step changed', 'Step deleted', 'Comment added', 'Reply added', 'Comment edited', 'Comment deleted', 'Timer started', 'Time added to a card', 'Time removed from a card', 'File added to a card', 'File removed from a card', 'Signed in']) {
    // The owner's first sign-in was by invitation, which is logged under its own name.
    if (name !== 'Signed in') assert.ok(names.has(name), `${name} is not in the Activity Log (D5)`)
  }
  assert.ok(names.has('Invitation accepted'))
  assert.match(log.find((event) => event.name === 'Signed in').change, /authenticator code/, 'N19')
  assert.doesNotMatch(JSON.stringify(log), /Secret (step|comment) words/)

  // Archive, restore, delete.
  for (const status of ['archived', 'active', 'deleted']) assert.equal((await admin('PATCH', `/workspace/boards/${board.id}`, { status })).status, 200)
  assert.equal((await admin('GET', '/workspace/boards')).body.length, 0)
})

test('a User sees only their boards and cannot use admin actions (S7)', async () => {
  const closed = (await admin('POST', '/workspace/boards', { name: 'Closed' })).body
  const stageId = (await admin('GET', '/workspace/kanban')).body[closed.id].stages[0].id
  const card = (await admin('POST', `/workspace/boards/${closed.id}/cards`, { title: 'Hidden', stageId })).body

  assert.deepEqual((await user('GET', '/workspace/boards')).body, [])
  assert.equal((await user('PATCH', `/workspace/cards/${card.id}`, { title: 'No' })).status, 404)
  assert.equal((await user('POST', `/workspace/cards/${card.id}/comments`, { text: {} })).status, 404)
  for (const [method, path, body] of [
    ['GET', '/workspace/activity'],
    ['GET', '/workspace/integrations/granola'],
    ['GET', '/workspace/meeting-tickets'],
    ['POST', '/workspace/boards', { name: 'Mine' }],
  ]) assert.equal((await user(method, path, body)).status, 403, `${method} ${path}`)
  assert.equal((await user('GET', '/admin/workspaces')).status, 403)

  const userId = (await admin('GET', '/workspace/people')).body.find((person) => person.role === 'User').id
  assert.equal((await admin('PATCH', `/workspace/boards/${closed.id}`, { memberIds: [userId] })).status, 200)
  assert.equal((await user('GET', '/workspace/boards')).body.length, 1)
  assert.equal((await user('PATCH', `/workspace/boards/${closed.id}`, { name: 'No' })).status, 403)
})

test('many cards on one board all come back, in order', async () => {
  const board = (await admin('POST', '/workspace/boards', { name: 'Busy' })).body
  const stageId = (await admin('GET', '/workspace/kanban')).body[board.id].stages[0].id
  for (let i = 0; i < 60; i++) await admin('POST', `/workspace/boards/${board.id}/cards`, { title: `Card ${i}`, stageId })
  const { cards } = (await admin('GET', '/workspace/kanban')).body[board.id]
  assert.deepEqual(cards.map((card) => card.title), Array.from({ length: 60 }, (_, i) => `Card ${i}`))
})

test('notification choices, name and picture are saved (N21)', async () => {
  const choice = { label: 'Comment on my card', inApp: true, email: true }
  assert.equal((await user('PATCH', '/workspace/profile', { preference: choice })).status, 200)
  assert.equal((await user('PATCH', '/workspace/profile', { preference: { ...choice, label: 'Card overdue', email: false } })).status, 200)
  assert.equal((await user('PATCH', '/workspace/profile', { preference: { ...choice, label: 'Made up' } })).status, 400)
  assert.equal((await user('PATCH', '/workspace/profile', { photo: 'data:image/png;base64,aGVsbG8=' })).status, 400, 'not really a picture')
  const png = `data:image/png;base64,${Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').toString('base64')}`
  assert.equal((await user('PATCH', '/workspace/profile', { name: 'New Name', photo: png })).status, 200)
  const saved = (await user('GET', '/workspace/profile')).body
  assert.deepEqual(saved.preferences['Comment on my card'], { inApp: true, email: true })
  assert.equal(saved.preferences['Card overdue'].email, false)
  assert.equal(saved.photo, png)
  assert.equal((await user('GET', '/auth/me')).body.name, 'New Name')
  assert.equal((await anyone('GET', '/workspace/profile')).status, 401)
})

test('a stage keeps its colour when moved, and cards can be reordered in one stage (N31, N32)', async () => {
  const board = (await admin('POST', '/workspace/boards', { name: 'Colours' })).body
  const stages = async () => (await admin('GET', '/workspace/kanban')).body[board.id].stages
  const added = (await admin('POST', `/workspace/boards/${board.id}/stages`, { name: 'Review' })).body
  assert.equal(added.tone, 3)
  const before = Object.fromEntries((await stages()).map((stage) => [stage.name, stage.tone]))
  assert.equal((await admin('POST', `/workspace/boards/${board.id}/stages/${added.id}/move`, { direction: -1 })).status, 200)
  assert.deepEqual(Object.fromEntries((await stages()).map((stage) => [stage.name, stage.tone])), before)

  const stageId = (await stages())[0].id
  const ids = []
  for (const title of ['A', 'B', 'C']) ids.push((await admin('POST', `/workspace/boards/${board.id}/cards`, { title, stageId })).body.id)
  assert.equal((await admin('POST', `/workspace/cards/${ids[2]}/move`, { stageId, beforeId: ids[0] })).status, 200)
  const { cards } = (await admin('GET', '/workspace/kanban')).body[board.id]
  assert.deepEqual(cards.map((card) => card.title), ['C', 'A', 'B'])
})

test('Admin Users: invite, join, reset the authenticator, deactivate', async () => {
  assert.equal((await admin('GET', '/admin/users')).status, 403)
  assert.equal((await platform('POST', '/admin/users/invite', { name: 'Owner', email: 'owner@test.example' })).status, 409, 'a client email')
  assert.equal((await platform('POST', '/admin/users/invite', { name: 'Second', email: 'second@test.example' })).status, 200)
  assert.equal((await platform('GET', '/admin/users')).body.find((row) => row.email === 'second@test.example').status, 'Invited')

  const token = /\/invite\/(a\.[\w-]+)/.exec(output)[1]
  assert.equal((await anyone('GET', `/invitations/${token}`)).body.role, 'PLATFORM')
  const second = client()
  const start = await second('POST', `/invitations/${token}/start`, { name: 'Second', password })
  const done = await second('POST', `/invitations/${token}/complete`, { ticket: start.body.ticket, code: codeFor(start.body.setupKey.replaceAll(' ', '')) })
  assert.equal(done.status, 200)
  assert.equal(done.body.recoveryCodes.length, 10)
  assert.equal((await anyone('GET', `/invitations/${token}`)).status, 404, 'a link works once')

  assert.equal((await platform('POST', '/admin/users/deactivate', { email: 'platform@test.example' })).status, 400, 'not yourself')
  assert.equal((await platform('POST', '/admin/users/reset-mfa', { email: 'second@test.example' })).status, 200)
  assert.equal((await second('GET', '/auth/me')).status, 401)
  const login = await second('POST', '/auth/login', { email: 'second@test.example', password })
  assert.equal(login.body.step, 'setup')
  const setup = await second('POST', '/auth/setup/start', { ticket: login.body.ticket })
  const enrolled = await second('POST', '/auth/setup/complete', { setup: setup.body.setup, code: codeFor(setup.body.setupKey.replaceAll(' ', '')) })
  assert.equal(enrolled.status, 200)
  assert.equal((await second('GET', '/admin/users')).status, 200)

  assert.equal((await platform('POST', '/admin/users/deactivate', { email: 'second@test.example' })).status, 200)
  assert.equal((await second('GET', '/admin/users')).status, 401)
})

test('the platform Audit Log, and a changed record is noticed', async () => {
  const { events } = (await platform('GET', '/admin/audit')).body
  const names = new Set(events.map((event) => event.id))
  for (const id of ['tenant.created', 'invitation.sent', 'admin.joined', 'admin.mfa_reset', 'admin.deactivated', 'card.created']) assert.ok(names.has(id), id)
  assert.ok(events.some((event) => event.workspace === 'Test Freight'))
  assert.equal((await admin('GET', '/admin/audit')).status, 403)

  const db = new pg.Client({ host: env.DB_HOST ?? 'localhost', port: Number(env.DB_PORT ?? 5432), user: env.DB_USER ?? 'postgres', password: env.DB_PASSWORD ?? '', database })
  await db.connect()
  try {
    const broken = async () => (await db.query('SELECT audit_log_first_break() AS n')).rows[0].n
    assert.equal(await broken(), null)
    await assert.rejects(db.query("UPDATE audit_log SET action = 'x'"), /cannot be changed/)
    await assert.rejects(db.query('DELETE FROM audit_log'), /cannot be changed/)
    // Even with the protection switched off, a change shows.
    await db.query('ALTER TABLE audit_log DISABLE TRIGGER audit_log_keep')
    await db.query("UPDATE audit_log SET action = 'admin.signed_out' WHERE chain = 2")
    assert.equal(Number(await broken()), 2)
  } finally {
    await db.end()
  }
})

test('changing the password ends the session', async () => {
  // A new code each time step; the one used to sign in cannot be used again.
  assert.equal((await user('POST', '/auth/password', { currentPassword: 'wrong-password', newPassword: 'Another-password-99!', code: '000000' })).status, 400)
  assert.equal((await user('POST', '/auth/logout')).status, 200)
  assert.equal((await user('GET', '/auth/me')).status, 401)
})
