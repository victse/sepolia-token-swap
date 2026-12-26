import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeBalanceOf, formatTokenAmount, parseTokenAmount } from '../src/lib/amounts.ts'

test('parses token base units without floating point', () => {
  assert.equal(parseTokenAmount('1.230001', 6), 1230001n)
  assert.equal(parseTokenAmount('0.00000001', 18), 10000000000n)
})

test('rejects malformed and over-precision amounts', () => {
  assert.equal(parseTokenAmount('1.2.3', 18), null)
  assert.equal(parseTokenAmount('-1', 18), null)
  assert.equal(parseTokenAmount('1.0000001', 6), null)
  assert.equal(parseTokenAmount('1e4', 18), null)
})

test('formats raw balances with bounded fractional digits', () => {
  assert.equal(formatTokenAmount(1234567n, 6), '1.2345')
  assert.equal(formatTokenAmount(5000000n, 6), '5')
  assert.equal(formatTokenAmount(123n, 0), '123')
})

test('encodes balanceOf for valid addresses only', () => {
  assert.equal(encodeBalanceOf('0x00000000000000000000000000000000000000aB'), `0x70a08231${'0'.repeat(62)}ab`)
  assert.equal(encodeBalanceOf('bad-address'), null)
})
