// npm run db:setup
// Creates the admin database (if missing) and its tables. Safe to run again.
import { config } from '../config.js'
import { createDatabaseIfMissing } from '../db/createDatabase.js'
import { migrate } from '../db/migrate.js'
import { adminPool, closeAllPools } from '../db/pools.js'

try {
  const created = await createDatabaseIfMissing(config.adminDbName)
  console.log(created ? `Created database ${config.adminDbName}` : `Database ${config.adminDbName} already exists`)
  const applied = await migrate(adminPool, 'admin')
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Admin database is up to date')
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
