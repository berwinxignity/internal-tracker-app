// npm test: the AI's proposals are checked, and only Granola's signed calls are accepted.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { checkTicket } from '../src/checks.ts'
import { isSignedBy } from '../src/webhookSignature.ts'

const input = {
  meeting: { transcript: [{ speaker: 'Them', text: 'Please fix the licence display.' }] },
  boards: [{ id: 'b1' }],
  members: [{ id: 'u1' }],
  openCards: [{ id: 'XG-4', boardId: 'b1', title: 'Licence display' }],
}
const proposed = {
  title: ' Fix the licence display ', owner_id: 'u1', board_id: 'b1', existing_card_id: null, due_date: '2026-12-18', quotes: [1],
}

test('ids that do not exist, made-up lines and bad dates are emptied and flagged', () => {
  const found = checkTicket({ ...proposed, owner_id: 'nobody', board_id: 'nowhere', due_date: 'Friday', quotes: [7] }, input)
  assert.deepEqual([found.owner_id, found.board_id, found.due_date, found.lines], [null, null, null, []])
  assert.deepEqual(found.warnings, ['no_owner', 'no_board', 'no_evidence'])
})

test('evidence is our transcript line; an unnamed speaker and an existing card are flagged', () => {
  const found = checkTicket({ ...proposed, existing_card_id: 'XG-4' }, input)
  assert.equal(found.title, 'Fix the licence display')
  assert.equal(found.lines[0].text, 'Please fix the licence display.')
  assert.deepEqual(found.warnings, ['speaker_unknown', 'may_exist'])
})

test('webhooks: the right signature only, and not an old one', () => {
  const key = Buffer.from('a-test-secret-of-32-bytes-length')
  const secret = `whsec_${key.toString('base64')}`
  const now = 1_800_000_000_000
  const headers = { id: 'msg_1', timestamp: String(now / 1000) }
  const body = '{"event_type":"note.generated"}'
  const signature = `v1,${createHmac('sha256', key).update(`${headers.id}.${headers.timestamp}.${body}`).digest('base64')}`

  assert.equal(isSignedBy(secret, { ...headers, signature }, body, now), true)
  assert.equal(isSignedBy(secret, { ...headers, signature }, `${body} `, now), false)
  assert.equal(isSignedBy(secret, { ...headers, signature: 'v1,AAAA' }, body, now), false)
  assert.equal(isSignedBy(secret, { ...headers, signature }, body, now + 3_600_000), false)
})
