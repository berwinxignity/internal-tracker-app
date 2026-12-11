import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type pg from 'pg'

export type MigrationKind = 'admin' | 'client'

const migrationsDir = (kind: MigrationKind) => fileURLToPath(new URL(`../../migrations/${kind}/`, import.meta.url))

/**
 * Runs every .sql file in migrations/<kind>/ that has not run yet, in file-name order.
 * Each file runs in one transaction, so a failed file leaves nothing half-done.
 * The applied names are kept in the "_migrations" table of that database.
 * Returns the names that were applied now.
 */
export async function migrate(pool: pg.Pool, kind: MigrationKind): Promise<string[]> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id         text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`)

  const dir = migrationsDir(kind)
  const files = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()
  const { rows } = await pool.query<{ id: string }>('SELECT id FROM _migrations')
  const done = new Set(rows.map((row) => row.id))

  const applied: string[] = []
  for (const file of files) {
    const id = file.replace(/\.sql$/, '')
    if (done.has(id)) continue
    const sql = await readFile(dir + file, 'utf8')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO _migrations (id) VALUES ($1)', [id])
      await client.query('COMMIT')
      applied.push(id)
    } catch (error) {
      await client.query('ROLLBACK')
      throw new Error(`Migration ${kind}/${file} failed: ${(error as Error).message}`)
    } finally {
      client.release()
    }
  }
  return applied
}
