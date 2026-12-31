// npm run db:backup: one dump per database (the admin one and every client's), in BACKUP_DIR/<date and time>.
// Keeps the newest BACKUP_KEEP folders (14). Run it every day. With S3_BUCKET set, each backup is also copied to
// Amazon S3 (backups/<date and time>/); otherwise copy the folder to another computer yourself.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { config } from '../config.js'
import { adminPool, closeAllPools } from '../db/pools.js'
import { putBackup, usesS3 } from '../fileStore.js'

const root = resolve(process.env.BACKUP_DIR || 'backups')
const keep = Math.max(1, Number(process.env.BACKUP_KEEP) || 14)
/** The folder of pg_dump, when it is not on the PATH (Windows: C:\Program Files\PostgreSQL\<version>\bin). */
const pgDump = process.env.PG_BIN ? join(process.env.PG_BIN, 'pg_dump') : 'pg_dump'
const FOLDER = /^\d{4}-\d{2}-\d{2}_\d{6}$/

const stamp = new Date().toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '')
const dir = join(root, stamp)
let isSaved = false

try {
  const { rows } = await adminPool.query<{ db_name: string }>('SELECT db_name FROM tenants WHERE db_ready ORDER BY public_ref')
  mkdirSync(dir, { recursive: true })
  for (const name of [config.adminDbName, ...rows.map((row) => row.db_name)]) {
    const args = ['--format=custom', `--file=${join(dir, `${name}.dump`)}`, `--host=${config.db.host}`, `--port=${config.db.port}`, `--username=${config.db.user}`, name]
    // The password goes in the environment, never in the command line.
    execFileSync(pgDump, args, { env: { ...process.env, PGPASSWORD: config.db.password }, stdio: 'inherit' })
  }
  const old = readdirSync(root).filter((name) => FOLDER.test(name)).sort().slice(0, -keep)
  for (const name of old) rmSync(join(root, name), { recursive: true, force: true })
  console.log(`${new Date().toISOString()} Saved ${rows.length + 1} databases in ${dir}`)
  isSaved = true
  if (usesS3) {
    for (const file of readdirSync(dir)) await putBackup(`${stamp}/${file}`, readFileSync(join(dir, file)))
    console.log(`Copied to Amazon S3, in backups/${stamp}/`)
  }
} catch (error) {
  // A half backup must not look like a whole one. A whole one that only failed to reach S3 is kept.
  if (!isSaved) rmSync(dir, { recursive: true, force: true })
  console.error(isSaved ? 'Copy to Amazon S3 failed:' : 'Backup failed:', (error as Error).message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
