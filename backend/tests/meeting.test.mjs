// npm test: speakers, talk time and length of a meeting from a transcript.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { endOf, summarise } from '../src/meeting.ts'

const at = (minute, second = 0) => `2026-12-14T10:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}Z`
const line = (speaker, start, end) => ({ speaker, text: 'words', start_time: start, end_time: end })

test('names when Granola knows them, else Me and Them', () => {
  const found = summarise([
    line({ source: 'microphone', attribution: 'me' }, at(0), at(1)),
    line({ source: 'speaker', attribution: 'them', name: 'Alice Smith' }, at(1), at(4)),
    line({ source: 'speaker', attribution: 'them' }, at(9), at(10)),
  ])
  assert.deepEqual(found.speakers.map((speaker) => [speaker.label, speaker.share]), [['Alice Smith', 60], ['Me', 20], ['Them', 20]])
  assert.equal(found.actualMinutes, 10)
})

test('a meeting ended when its last line ended', () => {
  const items = [line({ source: 'speaker' }, at(20), at(24, 13)), line({ source: 'microphone' }, at(2), at(3))]
  assert.equal(endOf(items), '2026-12-14T10:24:13.000Z')
  assert.equal(endOf([]), null)
  assert.equal(endOf([line({ source: 'microphone' }, at(0), at(0))]), null)
})

test('no usable times: no share and no length', () => {
  const found = summarise([line({ source: 'microphone', diarization_label: 'Speaker A' }, at(0), at(0))])
  assert.equal(found.actualMinutes, null)
  assert.deepEqual(found.speakers, [{ label: 'Speaker A', lines: 1, seconds: 0, share: null }])
})
