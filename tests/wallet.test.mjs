import test from 'node:test'
import assert from 'node:assert/strict'
import { getNativeBalance, getTokenBalance } from '../src/lib/wallet.ts'

test('reads ERC-20 balances with an encoded balanceOf call', async () => {
  const calls = []
  const provider = {
    request: async (args) => {
      calls.push(args)
      return '0x1f4'
    },
  }
  const balance = await getTokenBalance(
    provider,
    '0x0000000000000000000000000000000000000001',
    '0x00000000000000000000000000000000000000ab',
  )

  assert.equal(balance, 500n)
  assert.equal(calls[0].method, 'eth_call')
  assert.equal(calls[0].params[0].data, `0x70a08231${'0'.repeat(62)}ab`)
})

test('reads native ETH balance as bigint', async () => {
  const provider = { request: async () => '0xde0b6b3a7640000' }
  assert.equal(await getNativeBalance(provider, '0x00000000000000000000000000000000000000ab'), 1000000000000000000n)
})

test('rejects invalid wallet addresses before querying balances', async () => {
  let wasCalled = false
  const provider = { request: async () => { wasCalled = true; return '0x0' } }
  await assert.rejects(getTokenBalance(provider, '0x1', 'invalid'), /invalid address/)
  assert.equal(wasCalled, false)
})
