// The daily integrity check of the audit logs (requirements 2.4): the admin log and every client's log.
import type { FastifyBaseLogger } from 'fastify'
import type pg from 'pg'
import { notifyAdmins } from './adminNotify.js'
import { adminPool, tenantPool } from './db/pools.js'

/** The last record of one log when it was checked, so that removing the newest records is noticed too. */
interface Head {
  chain: string
  hash: string
}
interface Detail {
  heads: Record<string, Head>
  /** The databases whose log failed. */
  broken: string[]
}

async function checkLog(pool: pg.Pool, before: Head | undefined): Promise<{ ok: boolean; head?: Head }> {
  const first = await pool.query<{ broken: string | null }>('SELECT audit_log_first_break() AS broken')
  const head = (await pool.query<Head>('SELECT chain, hash FROM audit_log ORDER BY chain DESC LIMIT 1')).rows[0]
  const isStillThere = !before || (await pool.query('SELECT 1 FROM audit_log WHERE chain = $1 AND hash = $2', [before.chain, before.hash])).rowCount === 1
  return { ok: first.rows[0]?.broken === null && isStillThere, head }
}

export async function runAuditCheck(): Promise<void> {
  const last = (await adminPool.query<{ detail: Detail }>('SELECT detail FROM audit_checks ORDER BY id DESC LIMIT 1')).rows[0]?.detail
  const { rows } = await adminPool.query<{ db_name: string }>('SELECT db_name FROM tenants WHERE db_ready ORDER BY public_ref')
  const logs = [{ name: 'admin', pool: adminPool }, ...rows.map(({ db_name }) => ({ name: db_name, pool: tenantPool(db_name) }))]

  const detail: Detail = { heads: {}, broken: [] }
  for (const { name, pool } of logs) {
    const before = last?.heads[name]
    const result = await checkLog(pool, before)
    if (!result.ok) detail.broken.push(name)
    // A failed log keeps the old last record, so it stays reported until someone has looked.
    const head = result.ok ? result.head : (before ?? result.head)
    if (head) detail.heads[name] = head
  }
  await adminPool.query('INSERT INTO audit_checks (ok, detail) VALUES ($1, $2)', [detail.broken.length === 0, JSON.stringify(detail)])
  if (detail.broken.length) {
    await notifyAdmins({ kind: 'security', title: 'Audit log integrity check failed', body: `Records were changed or removed in: ${detail.broken.join(', ')}.` })
  }
}

export const lastAuditCheck = async () =>
  (await adminPool.query<{ at: Date; ok: boolean }>('SELECT at, ok FROM audit_checks ORDER BY id DESC LIMIT 1')).rows[0]

const nextTwoUtc = () => {
  const next = new Date()
  next.setUTCHours(2, 0, 0, 0)
  if (next.getTime() <= Date.now()) next.setUTCDate(next.getUTCDate() + 1)
  return next.getTime() - Date.now()
}

/** Checks when the server starts and then every day at 02:00 UTC. Returns how to stop. */
export function startAuditChecks(log: FastifyBaseLogger): () => void {
  let timer: NodeJS.Timeout | undefined
  const check = () => runAuditCheck().catch((error) => log.error(error, 'The audit log check could not run'))
  const plan = () => {
    timer = setTimeout(() => void check().then(plan), nextTwoUtc())
    timer.unref()
  }
  void check()
  plan()
  return () => clearTimeout(timer)
}
