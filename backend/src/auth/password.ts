import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

// scrypt is built into Node, so there is no package to install. Stored as "scrypt$N$r$p$salt$hash".
const N = 2 ** 15
const R = 8
const P = 1
const KEY_LENGTH = 64
const MAX_MEMORY = 64 * 1024 * 1024

export const MIN_PASSWORD_LENGTH = 12

// A few well-known passwords, the same as the front end's. A stand-in until a real breached-password list is used.
const COMMON_PASSWORDS = ['password1234', '123456789012', 'qwertyuiop12', 'administrator']

/** May this be someone's new password? (Requirements 6.1.) */
export function isAllowedPassword(password: string, current: string, email: string): boolean {
  const lower = password.toLowerCase()
  return (
    password.length >= MIN_PASSWORD_LENGTH &&
    password.length <= 256 &&
    password.normalize('NFKC') !== current.normalize('NFKC') &&
    !lower.includes(email.trim().toLowerCase()) &&
    !COMMON_PASSWORDS.includes(lower)
  )
}

function derive(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { N: n, r, p, maxmem: MAX_MEMORY }, (error, key) =>
      error ? reject(error) : resolve(key),
    )
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, N, R, P)
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$')
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = stored.split('$')
  if (scheme !== 'scrypt' || !n || !r || !p || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const actual = await derive(password, Buffer.from(salt, 'base64'), Number(n), Number(r), Number(p))
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

// Checked when the email is unknown, so an unknown email takes as long as a wrong password.
let dummyHash: Promise<string> | undefined
export function verifyAgainstDummy(password: string): Promise<boolean> {
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'))
  return dummyHash.then((hash) => verifyPassword(password, hash))
}
