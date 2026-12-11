import { assertSafeDbName, maintenancePool } from './pools.js'

/** Creates a database if it is not there yet. Returns true when it was created now. */
export async function createDatabaseIfMissing(dbName: string): Promise<boolean> {
  assertSafeDbName(dbName)
  const { rowCount } = await maintenancePool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])
  if (rowCount) return false
  // The name was checked above; CREATE DATABASE cannot use a $1 parameter.
  await maintenancePool.query(`CREATE DATABASE "${dbName}"`)
  return true
}
