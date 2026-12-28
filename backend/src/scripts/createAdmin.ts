// npm run admin:create -- --email you@company.com --name "Your Name" [--password "at least 12 characters"]
// Adds a Platform Admin and prints the authenticator key and 10 recovery codes. They are shown ONCE; save them.
import { randomBytes } from 'node:crypto'
import { parseArgs } from 'node:util'
import { requireSessionSecret } from '../config.js'
import { hashPassword, MIN_PASSWORD_LENGTH } from '../auth/password.js'
import { newRecoveryCodes, saveRecoveryCodes } from '../auth/recovery.js'
import { newSecret, otpauthUri } from '../auth/totp.js'
import { adminPool, closeAllPools } from '../db/pools.js'

const { values } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' }, password: { type: 'string' } } })

try {
  requireSessionSecret() // recovery codes are stored as a keyed hash
  if (!values.email || !values.name) throw new Error('Usage: npm run admin:create -- --email a@b.com --name "Name" [--password "..."]')
  const email = values.email.trim().toLowerCase()
  if (values.password !== undefined && values.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  const password = values.password ?? randomBytes(12).toString('base64url')
  const secret = newSecret()
  const recoveryCodes = newRecoveryCodes()

  const { rows } = await adminPool.query<{ id: string }>(
    'INSERT INTO platform_admins (email, name, password_hash, totp_secret, mfa_since) VALUES ($1, $2, $3, $4, now()) RETURNING id',
    [email, values.name, await hashPassword(password), secret],
  )
  await saveRecoveryCodes(adminPool, 'admin', rows[0]!.id, recoveryCodes)

  console.log(`Created Platform Admin ${email}`)
  if (values.password === undefined) console.log(`Password (shown once): ${password}`)
  console.log('Add it in Microsoft Authenticator: Add account > Other > "Enter code manually"')
  console.log(`Key: ${secret}`)
  console.log(`Link: ${otpauthUri(email, secret, 'Xignity Tracker')}`)
  console.log(`Recovery codes (each works once, shown once):\n  ${recoveryCodes.join('\n  ')}`)
} catch (error) {
  const message = (error as { code?: string }).code === '23505' ? 'That email is already a Platform Admin.' : (error as Error).message
  console.error(message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
