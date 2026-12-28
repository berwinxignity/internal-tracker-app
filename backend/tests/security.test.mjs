// npm test: comment pictures are checked by their content, and the API's security headers, CSRF check and rate limit.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRateLimit, isLimitedPath } from '../src/auth/rateLimit.ts'
import { CSRF_HEADER, isCrossSite } from '../src/csrf.ts'
import { isPicture } from '../src/images.ts'
import { apiSecurityHeaders } from '../src/securityHeaders.ts'

const bytes = (text) => Buffer.from(text, 'latin1')

test('a picture is accepted only when its content matches its type', () => {
  assert.equal(isPicture('image/png', bytes('\x89PNG\r\n\x1a\nrest')), true)
  assert.equal(isPicture('image/jpeg', bytes('\xff\xd8\xff\xe0rest')), true)
  assert.equal(isPicture('image/gif', bytes('GIF89arest')), true)
  assert.equal(isPicture('image/webp', bytes('RIFF1234WEBPrest')), true)

  assert.equal(isPicture('image/png', bytes('<script>alert(1)</script>')), false)
  assert.equal(isPicture('image/png', bytes('')), false)
  assert.equal(isPicture('image/svg+xml', bytes('<svg/>')), false)
  assert.equal(isPicture('constructor', bytes('x')), false)
})

test('https-only is asked for in production alone', () => {
  assert.equal(apiSecurityHeaders(false)['strict-transport-security'], undefined)
  assert.match(apiSecurityHeaders(true)['strict-transport-security'], /max-age/)
  assert.match(apiSecurityHeaders(false)['content-security-policy'], /frame-ancestors 'none'/)
})

test('a change needs the header of our own pages (S9)', () => {
  assert.equal(isCrossSite('POST', '/api/workspace/boards', {}), true)
  assert.equal(isCrossSite('PATCH', '/api/workspace/boards/1', { [CSRF_HEADER]: '1' }), false)
  assert.equal(isCrossSite('GET', '/api/workspace/boards', {}), false)
  assert.equal(isCrossSite('POST', '/api/webhooks/granola/1001', {}), false)
})

test('one address cannot try sign-ins without end (S8)', () => {
  assert.equal(isLimitedPath('/api/auth/login'), true)
  assert.equal(isLimitedPath('/api/invitations/1001.abc/complete'), true)
  assert.equal(isLimitedPath('/api/auth/me'), false)
  const allow = createRateLimit(3, 1000)
  assert.deepEqual([0, 1, 2, 3].map(() => allow('a', 10)), [true, true, true, false])
  assert.equal(allow('b', 10), true)
  assert.equal(allow('a', 2000), true)
})
