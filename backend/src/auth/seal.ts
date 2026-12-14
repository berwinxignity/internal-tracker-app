import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { config } from '../config.js'

// Locks a small piece of data so the browser can hold it but not read or change it (AES-256-GCM).
// Used while someone sets up their account: the chosen password and authenticator key wait here
// until the correct authenticator code arrives. Nothing is stored on the server in between.
const key = () => createHash('sha256').update(`${config.sessionSecret}:seal`).digest()

export function seal(data: unknown, minutes: number): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify({ data, exp: Date.now() + minutes * 60_000 }), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

export function unseal<T>(value: unknown): T | null {
  if (typeof value !== 'string') return null
  try {
    const raw = Buffer.from(value, 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
    const { data, exp } = JSON.parse(text) as { data: T; exp: number }
    return exp > Date.now() ? data : null
  } catch {
    return null // changed, or not made by this server
  }
}

// For secrets kept in the database, such as the API key of a connected app. They do not expire. The key comes
// from SESSION_SECRET: changing that secret makes them unreadable, and the app must be connected again.
const storedKey = () => createHash('sha256').update(`${config.sessionSecret}:stored`).digest()

export function encrypt(text: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', storedKey(), iv)
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

export function decrypt(value: string): string | null {
  try {
    const raw = Buffer.from(value, 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', storedKey(), raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
