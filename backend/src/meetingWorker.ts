// Collects new meetings and turns them into ticket suggestions, in the background.
// Granola's webhook puts a meeting in the queue at once; looking every few minutes catches what a webhook missed.
import type pg from 'pg'
import { decrypt } from './auth/seal.js'
import { checkTicket } from './checks.js'
import { adminPool, tenantPool } from './db/pools.js'
import { AiError, extractTickets, type MeetingInput, isAiReady } from './extract.js'
import { GranolaError, listNewNotes, readForAnalysis } from './granola.js'

const EVERY_MS = 2 * 60 * 1000
const MAX_ATTEMPTS = 3

export interface Settings {
  keyEnding: string
  /** Suggest tickets from meetings created after `since`, without being asked. */
  auto?: boolean
  since?: string
  webhookSecret?: string
  lastCheckedAt?: string
  lastError?: string
}

interface Connection {
  tenantId: string
  apiKey: string
  settings: Settings
}

async function findConnection(pool: pg.Pool): Promise<Connection | null> {
  const { rows } = await pool.query<{ tenantId: string; key: string; settings: Settings }>(
    `SELECT tenant_id AS "tenantId", access_token_enc AS key, settings FROM integrations
      WHERE provider = 'granola' AND status = 'connected'`,
  )
  const row = rows[0]
  const apiKey = row && decrypt(row.key)
  return row && apiKey ? { tenantId: row.tenantId, apiKey, settings: row.settings } : null
}

export async function queueMeeting(pool: pg.Pool, tenantId: string, noteId: string, title = ''): Promise<void> {
  await pool.query(`INSERT INTO granola_meetings (tenant_id, note_id, title) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, note_id) DO NOTHING`, [
    tenantId,
    noteId,
    title,
  ])
}

async function collect(pool: pg.Pool, { tenantId, apiKey, settings }: Connection) {
  let lastError = ''
  try {
    for (const note of await listNewNotes(apiKey, settings.since!)) await queueMeeting(pool, tenantId, note.id, note.title)
  } catch (error) {
    lastError = error instanceof GranolaError ? error.problem : 'unreachable'
  }
  await pool.query(`UPDATE integrations SET settings = settings || $2::jsonb WHERE tenant_id = $1 AND provider = 'granola'`, [
    tenantId,
    JSON.stringify({ lastCheckedAt: new Date().toISOString(), lastError }),
  ])
}

/** Everything the AI needs to place the work: the meeting, and the boards, people and open cards there are. */
async function gather(pool: pg.Pool, { tenantId, apiKey }: Connection, noteId: string) {
  const meeting = await readForAnalysis(apiKey, noteId)
  const tenant = (await pool.query<{ name: string }>('SELECT name FROM tenants WHERE id = $1', [tenantId])).rows[0]!
  const prefix = tenant.name.split(/[^\p{L}\p{N}]+/u).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase()
  const boards = await pool.query<{ id: string; name: string; description: string }>(
    "SELECT id, title AS name, description FROM boards WHERE state = 'active' ORDER BY created_at",
  )
  const members = await pool.query<{ id: string; name: string; email: string }>(
    "SELECT u.id, u.name, u.email FROM users u JOIN tenant_memberships m ON m.user_id = u.id WHERE m.status = 'active'",
  )
  const cards = await pool.query<{ uuid: string; number: number; boardId: string; title: string }>(
    `SELECT c.id AS uuid, c.number, c.board_id AS "boardId", c.title
       FROM cards c JOIN boards b ON b.id = c.board_id
      WHERE b.state = 'active' AND c.closed_at IS NULL AND c.deleted_at IS NULL ORDER BY c.updated_at DESC LIMIT 300`,
  )
  const input: MeetingInput = {
    meeting: { title: meeting.title, date: meeting.time.slice(0, 10), attendees: meeting.people, notes: meeting.notes, transcript: meeting.lines },
    boards: boards.rows,
    members: members.rows,
    openCards: cards.rows.map((card) => ({ id: `${prefix}-${card.number}`, boardId: card.boardId, title: card.title })),
  }
  const cardIds = new Map(cards.rows.map((card) => [`${prefix}-${card.number}`, card.uuid]))
  return { meeting, input, cardIds }
}

async function analyse(pool: pg.Pool, connection: Connection, row: { id: string; noteId: string }) {
  const { meeting, input, cardIds } = await gather(pool, connection, row.noteId)
  const found = await extractTickets(input)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Read again on request: what was not decided yet is replaced, decisions already made stay.
    await client.query("DELETE FROM ticket_suggestions WHERE meeting_id = $1 AND status = 'pending'", [row.id])
    for (const [position, proposed] of found.tickets.slice(0, 30).entries()) {
      const ticket = checkTicket(proposed, input)
      await client.query(
        `INSERT INTO ticket_suggestions (tenant_id, meeting_id, position, title, description, type, priority, due_date,
                                         owner_id, owner_name, board_id, existing_card_id, quotes, warnings)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          connection.tenantId, row.id, position, ticket.title, ticket.description, ticket.type, ticket.priority, ticket.due_date,
          ticket.owner_id, ticket.owner_name ?? '', ticket.board_id, ticket.existing_card_id ? cardIds.get(ticket.existing_card_id) : null,
          JSON.stringify(ticket.lines), JSON.stringify(ticket.warnings),
        ],
      )
    }
    await client.query(
      `UPDATE granola_meetings SET status = 'done', error = '', title = $2, summary = $3, decisions = $4, questions = $5,
              ended_at = $6, analysed_at = now() WHERE id = $1`,
      [row.id, meeting.title, found.summary, JSON.stringify(found.decisions), JSON.stringify(found.open_questions), meeting.endedAt],
    )
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

/** One at a time: each takes a while, and costs money. */
async function processQueue(pool: pg.Pool, connection: Connection) {
  for (;;) {
    const row = (
      await pool.query<{ id: string; noteId: string; attempts: number }>(
        `UPDATE granola_meetings SET status = 'processing', attempts = attempts + 1
          WHERE id = (SELECT id FROM granola_meetings WHERE status = 'queued' ORDER BY created_at LIMIT 1)
          RETURNING id, note_id AS "noteId", attempts`,
      )
    ).rows[0]
    if (!row) return
    try {
      await analyse(pool, connection, row)
    } catch (error) {
      const problem = error instanceof AiError || error instanceof GranolaError ? error.problem : 'failed'
      if (problem === 'failed') console.error('Meeting could not be analysed:', (error as Error).message)
      // A busy service is tried again later; anything else waits for a person.
      const again = (problem === 'ai_busy' || problem === 'busy') && row.attempts < MAX_ATTEMPTS
      await pool.query('UPDATE granola_meetings SET status = $2, error = $3 WHERE id = $1', [row.id, again ? 'queued' : 'failed', problem])
      if (again) return
    }
  }
}

let running: Promise<void> | null = null
let again = false

async function pass() {
  const { rows } = await adminPool.query<{ db_name: string }>('SELECT db_name FROM tenants WHERE db_ready AND suspended_at IS NULL')
  for (const { db_name } of rows) {
    try {
      const pool = tenantPool(db_name)
      const connection = await findConnection(pool)
      if (!connection) continue
      // Without an AI nothing new is collected; "since" stays, so those meetings are picked up once it is set up.
      if (connection.settings.auto && connection.settings.since && (await isAiReady())) await collect(pool, connection)
      await processQueue(pool, connection)
    } catch (error) {
      console.error(`Meetings of ${db_name}:`, (error as Error).message)
    }
  }
}

/** Looks now. Asked for while it is already looking, it looks once more afterwards. */
export function wakeMeetingWorker(): void {
  if (running) {
    again = true
    return
  }
  running = pass()
    .catch((error: unknown) => console.error('Meeting worker:', (error as Error).message))
    .finally(() => {
      running = null
      if (again) {
        again = false
        wakeMeetingWorker()
      }
    })
}

export async function startMeetingWorker(): Promise<() => void> {
  // What was being read when the server stopped is read again.
  const { rows } = await adminPool.query<{ db_name: string }>('SELECT db_name FROM tenants WHERE db_ready')
  for (const { db_name } of rows) {
    await tenantPool(db_name)
      .query("UPDATE granola_meetings SET status = 'queued' WHERE status = 'processing'")
      .catch((error: unknown) => console.error(`Meetings of ${db_name}:`, (error as Error).message))
  }
  const timer = setInterval(wakeMeetingWorker, EVERY_MS)
  wakeMeetingWorker()
  return () => clearInterval(timer)
}
