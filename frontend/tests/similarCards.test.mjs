// npm test: the "this may already exist" warning under a new card's title.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findSimilar } from '../src/similarCards.ts'

const cards = ['Fix the login button on phones', 'Update the privacy page', 'Add contact form to the website', 'Invoice'].map((title) => ({ title }))
const found = (title) => findSimilar(title, cards).map((card) => card.title)

test('finds the same work written another way', () => {
  assert.deepEqual(found('login button not working'), ['Fix the login button on phones'])
  assert.deepEqual(found('Contact forms on website'), ['Add contact form to the website'])
  assert.deepEqual(found('  invoice '), ['Invoice'])
})

test('one shared word, or only everyday words, is not enough', () => {
  assert.deepEqual(found('Update the home page'), [])
  assert.deepEqual(found('login'), [])
  assert.deepEqual(found('Add the new'), [])
  assert.deepEqual(found(''), [])
})
