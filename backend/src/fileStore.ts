import { randomUUID } from 'node:crypto'
import { AwsClient } from 'aws4fetch'
import { config } from './config.js'

/**
 * The contents of uploaded files: in Amazon S3 when S3_BUCKET is set, otherwise in card_attachments.data.
 * The bucket is private; people only get a file through this server, which checks who may open it.
 */
const { bucket, region, accessKeyId, secretAccessKey } = config.s3
const s3 = bucket ? new AwsClient({ accessKeyId, secretAccessKey, region, service: 's3', retries: 2 }) : null

export const usesS3 = s3 !== null

async function request(method: 'PUT' | 'GET' | 'DELETE', key: string, body?: Buffer) {
  if (!s3) throw new Error('This file is in Amazon S3, but S3_BUCKET is not set.')
  const response = await s3.fetch(`https://${bucket}.s3.${region}.amazonaws.com/${key}`, {
    method,
    body: body && new Uint8Array(body),
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`Amazon S3 answered ${response.status} to ${method} ${key}`)
  return response
}

/** Puts new contents in S3 and gives back its key. */
export async function putInS3(tenantId: string, bytes: Buffer): Promise<string> {
  const key = `${tenantId}/${randomUUID()}`
  await request('PUT', key, bytes)
  return key
}

/** A database backup, under "backups/" in the same bucket. Old ones are removed by a rule on the bucket. */
export async function putBackup(name: string, bytes: Buffer): Promise<void> {
  await request('PUT', `backups/${name}`, bytes)
}

/** What to save in the columns data and storage_key for a new file. */
export async function storeFile(tenantId: string, bytes: Buffer): Promise<[Buffer | null, string | null]> {
  return usesS3 ? [null, await putInS3(tenantId, bytes)] : [bytes, null]
}

export async function readFromS3(key: string): Promise<Buffer> {
  return Buffer.from(await (await request('GET', key)).arrayBuffer())
}

export async function fileBytes(row: { data: Buffer | null; storage_key: string | null }): Promise<Buffer> {
  // Without S3 settings, a copy still in the database is used.
  if (row.storage_key && (usesS3 || !row.data)) return readFromS3(row.storage_key)
  if (!row.data) throw new Error('A file has no contents.')
  return row.data
}

/** After the row is gone. A failure only leaves an unused object in the bucket, so it is noted, not raised. */
export async function dropFromS3(keys: readonly (string | null)[]): Promise<void> {
  for (const key of keys) {
    if (key) await request('DELETE', key).catch((error: Error) => console.error(error.message))
  }
}
