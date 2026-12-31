// npm run files:to-s3             copies the files still only in the database to Amazon S3 (the database keeps them)
// npm run files:to-s3 -- --clear  after checking the files open: removes the database copies that S3 holds
import { adminPool, closeAllPools, tenantPool } from '../db/pools.js'
import { putInS3, readFromS3, usesS3 } from '../fileStore.js'

const isClear = process.argv.includes('--clear')

try {
  if (!usesS3) throw new Error('Set S3_BUCKET and its keys in .env first.')
  const { rows: tenants } = await adminPool.query<{ db_name: string }>('SELECT db_name FROM tenants WHERE db_ready ORDER BY public_ref')
  for (const { db_name } of tenants) {
    const pool = tenantPool(db_name)
    const { rows } = await pool.query<{ id: string }>(
      `SELECT id FROM card_attachments WHERE data IS NOT NULL AND storage_key IS ${isClear ? 'NOT NULL' : 'NULL'}`,
    )
    // One at a time, so that only one file is in memory.
    for (const { id } of rows) {
      const file = (
        await pool.query<{ tenant_id: string; data: Buffer; storage_key: string | null }>(
          'SELECT tenant_id, data, storage_key FROM card_attachments WHERE id = $1',
          [id],
        )
      ).rows[0]
      if (!file) continue
      if (!isClear) {
        const key = await putInS3(file.tenant_id, file.data)
        await pool.query('UPDATE card_attachments SET storage_key = $1 WHERE id = $2', [key, id])
      } else if (file.storage_key && file.data.equals(await readFromS3(file.storage_key))) {
        await pool.query('UPDATE card_attachments SET data = NULL WHERE id = $1', [id])
      } else {
        throw new Error(`The copy in S3 of file ${id} is not the same. Nothing more was removed.`)
      }
    }
    console.log(`${db_name}: ${rows.length} file(s) ${isClear ? 'removed from the database' : 'copied to S3'}`)
  }
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
