import pg from 'pg'
import { config } from '../config.js'

// Database names are put into SQL text (CREATE DATABASE cannot take a parameter),
// so only plain lowercase names are allowed.
const SAFE_NAME = /^[a-z][a-z0-9_]{0,62}$/

export function assertSafeDbName(name: string): string {
  if (!SAFE_NAME.test(name)) throw new Error(`Unsafe database name: ${name}`)
  return name
}

/** Opening a connection takes about a quarter of a second, so idle ones are kept for a while (the default is 10 seconds). */
const IDLE_MS = 5 * 60_000

function makePool(database: string, max: number): pg.Pool {
  const pool = new pg.Pool({ ...config.db, database: assertSafeDbName(database), max, idleTimeoutMillis: IDLE_MS })
  // An idle connection can drop (server restart). Log it instead of crashing the process.
  pool.on('error', (error) => console.error(`Database ${database}:`, error.message))
  return pool
}

/** The admin database: only one. */
export const adminPool = makePool(config.adminDbName, 10)

/** Used only to create new databases. */
export const maintenancePool = makePool(config.maintenanceDbName, 2)

// One small pool per client database, opened the first time it is needed.
const tenantPools = new Map<string, pg.Pool>()

export function tenantPool(dbName: string): pg.Pool {
  let pool = tenantPools.get(dbName)
  if (!pool) {
    pool = makePool(dbName, 5)
    tenantPools.set(dbName, pool)
  }
  return pool
}

/** Finds a client's database from its number (the 1001 in /t/1001/...). */
export async function poolForTenantRef(publicRef: number, activeOnly = false): Promise<pg.Pool | null> {
  const { rows } = await adminPool.query<{ db_name: string }>(
    `SELECT db_name FROM tenants WHERE public_ref = $1 AND db_ready ${activeOnly ? 'AND suspended_at IS NULL' : ''}`,
    [publicRef],
  )
  const dbName = rows[0]?.db_name
  return dbName ? tenantPool(dbName) : null
}

export async function closeAllPools(): Promise<void> {
  await Promise.all([adminPool.end(), maintenancePool.end(), ...[...tenantPools.values()].map((pool) => pool.end())])
  tenantPools.clear()
}
