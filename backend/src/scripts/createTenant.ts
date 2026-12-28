// npm run tenant:create -- --slug acme --name "Acme Ltd" [--timezone Asia/Kolkata]
// Adds a client to the register, creates its own database and tables, then marks it ready.
import { parseArgs } from 'node:util'
import { config } from '../config.js'
import { createDatabaseIfMissing } from '../db/createDatabase.js'
import { migrate } from '../db/migrate.js'
import { adminPool, closeAllPools, tenantPool } from '../db/pools.js'

const { values } = parseArgs({
  options: {
    slug: { type: 'string' },
    name: { type: 'string' },
    timezone: { type: 'string', default: 'UTC' },
  },
})

try {
  const { slug, name, timezone } = values
  if (!slug || !name) throw new Error('Usage: npm run tenant:create -- --slug acme --name "Acme Ltd" [--timezone UTC]')
  if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(slug)) throw new Error('The slug must be lowercase letters, numbers and dashes.')

  // 1. Register the client. Its number (public_ref) is given by the database, starting at 1001.
  const { rows } = await adminPool.query<{ id: string; public_ref: string }>(
    `INSERT INTO tenants (slug, name, timezone) VALUES ($1, $2, $3) RETURNING id, public_ref`,
    [slug, name, timezone],
  )
  const tenant = rows[0]!
  const dbName = `${config.adminDbName}_c${tenant.public_ref}`
  await adminPool.query('UPDATE tenants SET db_name = $1 WHERE id = $2', [dbName, tenant.id])

  // 2. Create its database and tables.
  await createDatabaseIfMissing(dbName)
  const pool = tenantPool(dbName)
  await migrate(pool, 'client')

  // 3. Put the client's own details in its database (the one row of "tenants").
  await pool.query(
    `INSERT INTO tenants (id, public_ref, slug, name, timezone) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING`,
    [tenant.id, tenant.public_ref, slug, name, timezone],
  )

  // 4. Only now is the client ready to use.
  await adminPool.query('UPDATE tenants SET db_ready = true WHERE id = $1', [tenant.id])
  await adminPool.query(`INSERT INTO audit_log (tenant_id, action, detail) VALUES ($1, 'tenant.created', $2)`, [
    tenant.id,
    JSON.stringify({ slug, db_name: dbName }),
  ])
  console.log(`Created client ${name} (number ${tenant.public_ref}) with database ${dbName}`)
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
