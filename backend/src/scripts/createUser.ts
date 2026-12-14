// npm run user:create -- --client 1001 --email a@b.com --name "Name" --role ADMIN|MEMBER [--password "..."]
// Adds a person to one client, for testing until the invitation flow is built. ADMIN = Tenant Admin, MEMBER = Tenant User.
// Prints the authenticator key and 10 recovery codes ONCE.
import { randomBytes } from 'node:crypto'
import { parseArgs } from 'node:util'
import { requireSessionSecret } from '../config.js'
import { hashPassword, MIN_PASSWORD_LENGTH } from '../auth/password.js'
import { newRecoveryCodes, saveRecoveryCodes } from '../auth/recovery.js'
import { newSecret, otpauthUri } from '../auth/totp.js'
import { adminPool, closeAllPools, poolForTenantRef } from '../db/pools.js'

const { values } = parseArgs({
  options: {
    client: { type: 'string' },
    email: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string' },
    password: { type: 'string' },
  },
})

try {
  requireSessionSecret() // recovery codes are stored as a keyed hash
  const role = values.role?.toUpperCase()
  if (!values.client || !values.email || !values.name || (role !== 'ADMIN' && role !== 'MEMBER')) {
    throw new Error('Usage: npm run user:create -- --client 1001 --email a@b.com --name "Name" --role ADMIN|MEMBER [--password "..."]')
  }
  if (values.password !== undefined && values.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  const email = values.email.trim().toLowerCase()
  const password = values.password ?? randomBytes(12).toString('base64url')
  const secret = newSecret()
  const recoveryCodes = newRecoveryCodes()

  const pool = await poolForTenantRef(Number(values.client))
  if (!pool) throw new Error(`No ready client with number ${values.client}.`)
  const tenant = (await pool.query<{ id: string }>('SELECT id FROM tenants')).rows[0]!

  // The person goes in the client's own database; only the email goes in the admin register.
  const connection = await pool.connect()
  let userId: string
  try {
    await connection.query('BEGIN')
    const user = await connection.query<{ id: string }>(
      `INSERT INTO users (email, name, password_hash, totp_secret, verified_at) VALUES ($1, $2, $3, $4, now()) RETURNING id`,
      [email, values.name, await hashPassword(password), secret],
    )
    userId = user.rows[0]!.id
    await connection.query('INSERT INTO tenant_memberships (tenant_id, user_id, tenant_role) VALUES ($1, $2, $3)', [
      tenant.id,
      userId,
      role,
    ])
    await connection.query('COMMIT')
  } catch (error) {
    await connection.query('ROLLBACK')
    throw error
  } finally {
    connection.release()
  }
  await saveRecoveryCodes(pool, 'user', userId, recoveryCodes)
  await adminPool.query('INSERT INTO client_logins (tenant_id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [tenant.id, email])

  console.log(`Created ${role === 'ADMIN' ? 'Tenant Admin' : 'Tenant User'} ${email} in client ${values.client}`)
  if (values.password === undefined) console.log(`Password (shown once): ${password}`)
  console.log('Add it in Microsoft Authenticator: Add account > Other > "Enter code manually"')
  console.log(`Key: ${secret}`)
  console.log(`Link: ${otpauthUri(email, secret, 'Xignity Tracker')}`)
  console.log(`Recovery codes (each works once, shown once):\n  ${recoveryCodes.join('\n  ')}`)
} catch (error) {
  const message = (error as { code?: string }).code === '23505' ? 'That email already exists in this client.' : (error as Error).message
  console.error(message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
