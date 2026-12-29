// Run with: npm run test:unit (Node strips the TypeScript types).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { centsToInput, formatCents, formatDollars, parseCents, sumCents } from './index.ts'

test('parseCents reads typed amounts without floats', () => {
  const ok = { '420': 42000, '420.5': 42050, '420.50': 42050, '.75': 75, '$1,234.56': 123456, ' 0.07 ': 7, '0': 0, '19.99': 1999, '420.': 42000 }
  for (const [text, cents] of Object.entries(ok)) assert.equal(parseCents(text), cents, text)
  // 0.1 + 0.2 style float errors can't happen: 1.10 is exactly 110.
  assert.equal(parseCents('1.10'), 110)
})

test('parseCents refuses what is not an amount', () => {
  for (const text of ['', '.', 'abc', '-5', '1.234', '1.2.3', '12a', '100000000', '10000000.01']) {
    assert.equal(parseCents(text), null, text)
  }
  assert.equal(parseCents('10000000'), 1_000_000_000)
})

test('formatCents shows cents only when there are some', () => {
  assert.equal(formatCents(42000), '$420')
  assert.equal(formatCents(42050), '$420.50')
  assert.equal(formatCents(123456789), '$1,234,567.89')
  assert.equal(formatCents(42000, { cents: 'always' }), '$420.00')
  assert.equal(formatCents(5), '$0.05')
  assert.equal(formatCents(0), '$0')
  assert.equal(formatCents(-6000), '\u2212$60')
  assert.equal(formatCents(18600, { signed: true }), '+$186')
  assert.throws(() => formatCents(1.5))
})

test('formatDollars shows API-rounded whole dollars', () => {
  assert.equal(formatDollars(1102), '$1,102')
  assert.equal(formatDollars(-120), '\u2212$120')
  assert.equal(formatDollars(186, { signed: true }), '+$186')
})

test('centsToInput round-trips with parseCents', () => {
  for (const c of [0, 5, 42000, 42050, 123456]) assert.equal(parseCents(centsToInput(c)), c)
  assert.equal(centsToInput(42050), '420.50')
})

test('sumCents adds typed amounts, skipping blanks', () => {
  assert.equal(sumCents([18600, null, 23400]), 42000)
  assert.equal(sumCents([]), 0)
})
