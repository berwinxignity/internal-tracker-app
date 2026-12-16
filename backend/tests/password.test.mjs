// npm test: which new passwords are accepted (requirements 6.1).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hashPassword, isAllowedPassword, verifyPassword } from '../src/auth/password.ts'

const current = 'old-password-here'
const email = 'ana@acme.test'

test('a long, different password is accepted', () => {
  assert.equal(isAllowedPassword('a-brand-new-password', current, email), true)
})

test('too short, unchanged, common or holding the email is refused', () => {
  for (const password of ['elevenchars', current, 'Password1234', 'x-ANA@acme.test-x', 'a'.repeat(257)]) {
    assert.equal(isAllowedPassword(password, current, email), false, password.slice(0, 30))
  }
})

test('a saved password is checked against its hash only', async () => {
  const stored = await hashPassword('a-brand-new-password')
  assert.equal(await verifyPassword('a-brand-new-password', stored), true)
  assert.equal(await verifyPassword(current, stored), false)
})
