// npm run user:password -- --client 1001 --email a@b.com
// Sets a new password for a client person, until "Forgot password" is built. The password is typed at the
// prompt (not shown), so it does not end up in the terminal history. The authenticator stays the same.
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { parseArgs } from 'node:util'
import { hashPassword, MIN_PASSWORD_LENGTH } from '../auth/password.js'
import { closeAllPools, poolForTenantRef } from '../db/pools.js'

const { values } = parseArgs({ options: { client: { type: 'string' }, email: { type: 'string' } } })

/** Asks for two lines without showing what is typed. */
async function askTwice(): Promise<[string, string]> {
  let isHidden = false
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!isHidden) process.stdout.write(chunk)
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output, terminal: true })
  const ask = async (question: string) => {
    isHidden = false
    const answer = prompt.question(question) // writes the question at once
    isHidden = true
    const typed = await answer
    process.stdout.write('\n')
    return typed
  }
  try {
    return [await ask(`New password (at least ${MIN_PASSWORD_LENGTH} characters): `), await ask('Type it again: ')]
  } finally {
    prompt.close()
  }
}

try {
  if (!values.client || !values.email) throw new Error('Usage: npm run user:password -- --client 1001 --email a@b.com')
  const email = values.email.trim().toLowerCase()
  const pool = await poolForTenantRef(Number(values.client))
  if (!pool) throw new Error(`No ready client with number ${values.client}.`)
  const user = (
    await pool.query<{ id: string; tenant_id: string }>(
      'SELECT u.id, m.tenant_id FROM users u JOIN tenant_memberships m ON m.user_id = u.id WHERE lower(u.email) = $1',
      [email],
    )
  ).rows[0]
  if (!user) throw new Error(`${email} is not in client ${values.client}.`)

  const [password, again] = await askTwice()
  if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  if (password !== again) throw new Error('The two passwords are not the same. Nothing was changed.')

  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(password), user.id])
  await pool.query(`INSERT INTO audit_log (actor_user_id, tenant_id, action) VALUES ($1, $2, 'user.password_set')`, [user.id, user.tenant_id])
  console.log(`Password changed for ${email}.`)
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  await closeAllPools()
}
