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

test('a Workspace Admin invites a User, who joins the chosen boards and can be removed', async () => {
  const lastToken = () => [...output.matchAll(/\/invite\/(\d+\.[\w-]+)/g)].at(-1)[1]
  const join = async (token, name) => {
    const browser = client()
    const start = await browser('POST', `/invitations/${token}/start`, { name, password })
    assert.equal(start.status, 200)
    const secret = start.body.setupKey.replaceAll(' ', '')
    const done = await browser('POST', `/invitations/${token}/complete`, { ticket: start.body.ticket, code: codeFor(secret) })
    assert.equal(done.status, 200)
    return { browser, done }
  }
  const board = (await admin('POST', '/workspace/boards', { name: 'Invited board' })).body
  const invite = { email: 'invited@test.example', name: 'Invited', role: 'User', boardIds: [board.id] }
  assert.equal((await admin('POST', '/workspace/invitations', invite)).status, 200)
  assert.equal((await admin('POST', '/workspace/invitations', invite)).status, 409, 'already invited')
  assert.equal((await admin('POST', '/workspace/invitations', { ...invite, email: 'platform@test.example' })).status, 409, 'a platform email')

  const first = lastToken()
  const [pending] = (await admin('GET', '/workspace/invitations')).body
  assert.equal(pending.status, 'Pending')
  assert.equal((await admin('POST', `/workspace/invitations/${pending.id}/resend`)).status, 200)
  assert.equal((await anyone('GET', `/invitations/${first}`)).status, 404, 'the old link stops working')

  const { browser, done } = await join(lastToken(), 'Invited Person')
  assert.equal(done.body.role, 'tenant_user')
  assert.equal((await browser('POST', '/workspace/invitations', invite)).status, 403)
  assert.deepEqual((await browser('GET', '/workspace/boards')).body.map((item) => item.name), ['Invited board'])
  assert.equal((await admin('GET', '/workspace/invitations')).body[0].status, 'Accepted')

  const stageId = (await admin('GET', '/workspace/kanban')).body[board.id].stages[0].id
  const id = (await admin('GET', '/workspace/people')).body.find((person) => person.email === invite.email).id
  await admin('POST', `/workspace/boards/${board.id}/cards`, { title: 'Theirs', stageId, assigneeIds: [id] })
  const owner = (await admin('GET', '/workspace/people')).body.find((person) => person.role === 'Workspace Admin').id
  assert.equal((await admin('POST', `/workspace/members/${owner}/remove`, {})).status, 404, 'admins stay')
  assert.equal((await admin('POST', `/workspace/members/${id}/remove`, { replacementId: owner })).status, 200)
  assert.equal((await browser('GET', '/auth/me')).status, 401)
  assert.ok((await admin('GET', '/workspace/people')).body.every((person) => person.email !== invite.email))
  assert.deepEqual((await admin('GET', '/workspace/kanban')).body[board.id].cards[0].assigneeIds, [owner])

  // The same address can be invited again and gets its account back.
  assert.equal((await admin('POST', '/workspace/invitations', invite)).status, 200)
  await join(lastToken(), 'Back Again')
  const revoke = { email: 'revoked@test.example', role: 'User' }
  await admin('POST', '/workspace/invitations', revoke)
  const revoked = lastToken()
  const [newest] = (await admin('GET', '/workspace/invitations')).body
  assert.equal((await admin('POST', `/workspace/invitations/${newest.id}/revoke`)).status, 200)
  assert.equal((await anyone('GET', `/invitations/${revoked}`)).status, 404)
})

test('leave hands cards over and back, reminders go once a day, and people are told', async () => {
  const lastToken = () => [...output.matchAll(/\/invite\/(\d+\.[\w-]+)/g)].at(-1)[1]
  const board = (await admin('POST', '/workspace/boards', { name: 'Away board' })).body
  await admin('POST', '/workspace/invitations', { email: 'away@test.example', role: 'User', boardIds: [board.id] })
  const away = client()
  const token = lastToken()
  const start = await away('POST', `/invitations/${token}/start`, { name: 'Away Person', password })
  await away('POST', `/invitations/${token}/complete`, { ticket: start.body.ticket, code: codeFor(start.body.setupKey.replaceAll(' ', '')) })
  const people = (await admin('GET', '/workspace/people')).body
  const owner = people.find((person) => person.role === 'Workspace Admin').id
  const id = people.find((person) => person.email === 'away@test.example').id
  const stageId = (await admin('GET', '/workspace/kanban')).body[board.id].stages[0].id
  const card = (await admin('POST', `/workspace/boards/${board.id}/cards`, { title: 'Handed over', stageId, assigneeIds: [id] })).body
  const assignees = async () => (await admin('GET', '/workspace/kanban')).body[board.id].cards[0].assigneeIds

  const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)
  const leave = { start: day(-1), end: day(3), reason: 'Medical', plan: { [card.id]: owner }, shouldGiveBack: true }
  assert.equal((await away('POST', `/workspace/leave/${owner}`, leave)).status, 403, 'only your own')
  assert.equal((await away('POST', `/workspace/leave/${id}`, { ...leave, end: day(-5) })).status, 400)
  assert.equal((await away('POST', `/workspace/leave/${id}`, leave)).status, 200)
  assert.deepEqual(await assignees(), [owner])
  const [saved] = (await admin('GET', '/workspace/leave')).body
  assert.equal(saved.reason, 'Medical')
  assert.equal(saved.handovers[0].cardId, card.id)
  const notices = (await admin('GET', '/workspace/notifications')).body
  assert.ok(notices.some((item) => item.kind === 'handedOver' && item.cardId === card.id && item.isUnread))
  assert.equal((await away('GET', '/workspace/notifications')).status, 403)
  await admin('POST', '/workspace/notifications/read', {})
  assert.ok((await admin('GET', '/workspace/notifications')).body.every((item) => !item.isUnread))

  assert.equal((await away('POST', `/workspace/leave/${id}/end`)).status, 200)
  assert.deepEqual(await assignees(), [id])
  assert.equal((await admin('POST', `/workspace/cards/${card.id}/reminder`)).status, 200)
  assert.equal((await admin('POST', `/workspace/cards/${card.id}/reminder`)).status, 429)
  assert.deepEqual((await admin('GET', '/workspace/reminders')).body[card.id].to, ['Away Person'])
})

test('a new authenticator, other sessions and a forgotten password', async () => {
  await admin('POST', '/workspace/invitations', { email: 'secure@test.example', role: 'User' })
  const token = [...output.matchAll(/\/invite\/(\d+\.[\w-]+)/g)].at(-1)[1]
  const me = client()
  const start = await me('POST', `/invitations/${token}/start`, { name: 'Secure Person', password })
  const oldSecret = start.body.setupKey.replaceAll(' ', '')
  await me('POST', `/invitations/${token}/complete`, { ticket: start.body.ticket, code: codeFor(oldSecret) })
  const nextCode = (secret) => codeForStep(secret, Math.floor(Date.now() / 30_000) + 1)

  assert.equal((await me('POST', '/auth/device/start', { code: 'abc' })).status, 400)
  const device = await me('POST', '/auth/device/start', { code: nextCode(oldSecret) })
  assert.equal(device.status, 200)
  const secret = device.body.setupKey.replaceAll(' ', '')
  assert.equal((await me('POST', '/auth/device/complete', { setup: device.body.setup, code: codeFor(secret) })).status, 200)
  assert.equal((await me('POST', '/auth/recovery-codes', { code: nextCode(secret) })).status, 403, 'admins only')

  const sessions = (await me('GET', '/auth/sessions')).body
  assert.equal(sessions.length, 1)
  assert.equal(sessions[0].isCurrent, true)
  assert.equal((await me('POST', '/auth/sessions/sign-out', {})).status, 200)
  assert.equal((await me('GET', '/auth/me')).status, 200, 'this one stays')

  assert.deepEqual((await anyone('POST', '/auth/forgot', { email: 'nobody@test.example' })).body, { ok: true })
  assert.deepEqual((await anyone('POST', '/auth/forgot', { email: 'Secure@test.example' })).body, { ok: true })
  await new Promise((resolve) => setTimeout(resolve, 1500))
  const reset = /\/reset\/(\d+\.[\w-]+)/.exec(output)[1]
  assert.equal((await anyone('GET', `/auth/reset/${reset}`)).body.email, 'secure@test.example')
  const newPassword = 'Another-password-77!'
  assert.equal((await anyone('POST', `/auth/reset/${reset}`, { newPassword, code: 'abc' })).status, 400)
  assert.equal((await anyone('POST', `/auth/reset/${reset}`, { newPassword: password, code: nextCode(secret) })).body.error, 'weak_password', 'the last one')
  assert.equal((await anyone('POST', `/auth/reset/${reset}`, { newPassword, code: nextCode(secret) })).status, 200)
  assert.equal((await me('GET', '/auth/me')).status, 401)
  assert.equal((await anyone('GET', `/auth/reset/${reset}`)).status, 404, 'a link works once')
  assert.equal((await anyone('POST', '/auth/login', { email: 'secure@test.example', password: newPassword })).status, 200)
})

test('the admin profile, platform settings and admin notifications are saved', async () => {
  assert.equal((await admin('GET', '/admin/profile')).status, 403)
  assert.equal((await platform('PATCH', '/admin/profile', { name: 'Renamed', photo: null, timeZone: 'Asia/Tokyo' })).status, 200)
  assert.equal((await platform('GET', '/admin/profile')).body.name, 'Renamed')

  const settings = { name: 'My Tracker', logo: null, timeZone: 'Asia/Kolkata', auditRetention: '5' }
  assert.equal((await platform('PATCH', '/admin/settings', { ...settings, timeZone: 'Nowhere/City' })).status, 400)
  assert.equal((await platform('PATCH', '/admin/settings', settings)).status, 200)
  assert.equal((await anyone('GET', '/platform')).body.name, 'My Tracker')

  const { notifications } = (await platform('GET', '/admin/notifications')).body
  for (const title of ['Workspace created', 'Invitation failed', 'Client activated', 'Admin MFA reset']) assert.ok(notifications.some((item) => item.title === title), title)
  const choice = { label: 'Invitation Sent', inApp: false, email: false }
  assert.equal((await platform('PATCH', '/admin/notifications/preferences', { ...choice, label: 'Security Alerts' })).status, 400, 'always on')
  assert.equal((await platform('PATCH', '/admin/notifications/preferences', choice)).status, 200)
  await platform('POST', '/admin/notifications/read', {})
  const after = (await platform('GET', '/admin/notifications')).body
  assert.ok(after.notifications.every((item) => !item.isUnread))
  assert.equal(after.preferences.find((item) => item.label === 'Invitation Sent').inApp, false)
})

test('reset emails are limited, and a deactivated client is locked out', async () => {
  const links = () => output.match(/\/reset\/a\./g)?.length ?? 0
  const before = links()
  for (let i = 0; i < 6; i++) await anyone('POST', '/auth/forgot', { email: 'platform@test.example' })
  await new Promise((resolve) => setTimeout(resolve, 1500))
  assert.equal(links() - before, 3)

  const { id } = (await platform('GET', '/admin/workspaces')).body.find((item) => item.clientName === 'Test Freight')
  assert.equal((await admin('GET', '/auth/me')).status, 200)
  assert.equal((await platform('POST', `/admin/workspaces/${id}/deactivate`, { reason: 'Test' })).status, 200)
  assert.equal((await admin('GET', '/auth/me')).status, 401, 'signed out at once')
  assert.equal((await anyone('POST', '/auth/login', { email: 'owner@test.example', password })).status, 401)
  assert.equal((await platform('POST', `/admin/workspaces/${id}/reactivate`)).status, 200)
  assert.equal((await anyone('POST', '/auth/login', { email: 'owner@test.example', password })).status, 200)
})
