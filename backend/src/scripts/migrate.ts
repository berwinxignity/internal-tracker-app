// npm run db:migrate
// Brings the admin database and every ready client database up to the latest tables.
import { migrate } from '../db/migrate.js'
import { adminPool, closeAllPools, tenantPool } from '../db/pools.js'

try {
  const adminApplied = await migrate(adminPool, 'admin')
  console.log(`admin: ${adminApplied.length ? adminApplied.join(', ') : 'up to date'}`)

  const { rows } = await adminPool.query<{ db_name: string }>(
    'SELECT db_name FROM tenants WHERE db_ready ORDER BY public_ref',
  )
  for (const { db_name } of rows) {
    const applied = await migrate(tenantPool(db_name), 'client')
    console.log(`${db_name}: ${applied.length ? applied.join(', ') : 'up to date'}`)
  }
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
