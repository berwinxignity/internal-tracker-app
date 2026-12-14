import { createHmac, randomInt } from 'node:crypto'
import type pg from 'pg'
import { config } from '../config.js'

// Same look as the front end's sample: "7KQ2-M9XD" (no 0, 1, I, O so they are easy to read out).
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const COUNT = 10

const part = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
export const newRecoveryCodes = (): string[] => Array.from({ length: COUNT }, () => `${part()}-${part()}`)

/** Capital letters, spaces and the dash do not matter when typing a code. */
export const compactCode = (code: string) => code.replace(/[\s-]/g, '').toUpperCase()

/** A recovery code has 8 letters or digits; an authenticator code has 6 digits. */
export const looksLikeRecoveryCode = (code: string) => compactCode(code).length === 8

// Keyed with SESSION_SECRET, so a copy of the database alone cannot be used to guess the codes.
export const hashRecoveryCode = (code: string) => createHmac('sha256', config.sessionSecret).update(compactCode(code)).digest('hex')

// Fixed names only (never from user input), because table and column names cannot be query parameters.
const TARGETS = {
  admin: { table: 'admin_recovery_codes', owner: 'admin_id' },
  user: { table: 'recovery_codes', owner: 'user_id' },
} as const
export type RecoveryTarget = keyof typeof TARGETS

/** Replaces all the person's recovery codes; the old ones stop working. */
export async function saveRecoveryCodes(pool: pg.Pool, target: RecoveryTarget, ownerId: string, codes: string[]): Promise<void> {
  const { table, owner } = TARGETS[target]
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`DELETE FROM ${table} WHERE ${owner} = $1`, [ownerId])
    for (const code of codes) {
      await client.query(`INSERT INTO ${table} (${owner}, code_hash) VALUES ($1, $2)`, [ownerId, hashRecoveryCode(code)])
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

/** Each code works once: true only for the one request that marks it used. */
export async function useRecoveryCode(pool: pg.Pool, target: RecoveryTarget, ownerId: string, code: string): Promise<boolean> {
  const { table, owner } = TARGETS[target]
  const result = await pool.query(`UPDATE ${table} SET used_at = now() WHERE ${owner} = $1 AND code_hash = $2 AND used_at IS NULL`, [
    ownerId,
    hashRecoveryCode(code),
  ])
  return result.rowCount === 1
}
