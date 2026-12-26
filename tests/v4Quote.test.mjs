import test from 'node:test'
import assert from 'node:assert/strict'
import {
  encodeV4ExactInputSingle,
  formatPoolFee,
  minimumReceived,
  quoteV4ExactInput,
  SEPOLIA_V4_QUOTER,
} from '../src/lib/v4Quote.ts'

const weth = '0xfff9976782d46cc05630d1f6ebab18b2324d6b14'
const usdc = '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238'

function returnQuote(amountOut, gas = 150000) {
  return `0x${BigInt(amountOut).toString(16).padStart(64, '0')}${BigInt(gas).toString(16).padStart(64, '0')}`
}

test('encodes the standard v4 exact-input quoter call with sorted pool currencies', () => {
  const data = encodeV4ExactInputSingle(weth, usdc, 123n, 500, 10)
  assert.equal(data.slice(0, 10), '0xaa9d21cb')
  assert.equal(data.slice(10, 74), '0'.repeat(62) + '20')

  const words = Array.from({ length: 10 }, (_, index) => data.slice(74 + index * 64, 138 + index * 64))
  assert.equal(words[0], usdc.slice(2).toLowerCase().padStart(64, '0'))
  assert.equal(words[1], weth.slice(2).toLowerCase().padStart(64, '0'))
  assert.equal(BigInt(`0x${words[2]}`), 500n)
  assert.equal(BigInt(`0x${words[3]}`), 10n)
  assert.equal(BigInt(`0x${words[4]}`), 0n)
  assert.equal(BigInt(`0x${words[5]}`), 0n)
  assert.equal(BigInt(`0x${words[6]}`), 123n)
  assert.equal(BigInt(`0x${words[7]}`), 256n)
  assert.equal(BigInt(`0x${words[8]}`), 0n)
  assert.equal(SEPOLIA_V4_QUOTER, '0x68afa8b853caa7a2d40b0f6aee5c4dbc147c8244')
})

test('matches the official Uniswap SDK v4 Quoter calldata golden vector', () => {
  const nativeEth = '0x0000000000000000000000000000000000000000'
  const token = '0xfb12a16f5842ba4886130caa6664ab5db2d2f2fb'
  const data = encodeV4ExactInputSingle(nativeEth, token, 10n ** 15n, 2500, 60)
  assert.equal(data, '0xaa9d21cb'
    + '0000000000000000000000000000000000000000000000000000000000000020'
    + '0000000000000000000000000000000000000000000000000000000000000000'
    + '000000000000000000000000fb12a16f5842ba4886130caa6664ab5db2d2f2fb'
    + '00000000000000000000000000000000000000000000000000000000000009c4'
    + '000000000000000000000000000000000000000000000000000000000000003c'
    + '0000000000000000000000000000000000000000000000000000000000000000'
    + '0000000000000000000000000000000000000000000000000000000000000001'
    + '00000000000000000000000000000000000000000000000000038d7ea4c68000'
    + '0000000000000000000000000000000000000000000000000000000000000100'
    + '0000000000000000000000000000000000000000000000000000000000000000')
})

test('probes standard v4 fee tiers and selects the highest output quote', async () => {
  const calls = []
  const outputs = [100n, 250n, 175n, 50n]
  const provider = {
    request: async ({ method, params }) => {
      assert.equal(method, 'eth_call')
      calls.push(params[0])
      return returnQuote(outputs[calls.length - 1], 100000 + calls.length)
    },
  }
  const quote = await quoteV4ExactInput(provider, weth, usdc, 1000n)
  assert.equal(calls.length, 4)
  assert.equal(calls.every((call) => call.to === SEPOLIA_V4_QUOTER), true)
  assert.equal(quote.amountOut, 250n)
  assert.equal(quote.fee, 500)
  assert.equal(quote.tickSpacing, 10)
})

test('fails closed if every pool call reverts or returns invalid data', async () => {
  const provider = { request: async () => { throw new Error('pool missing') } }
  await assert.rejects(quoteV4ExactInput(provider, weth, usdc, 1000n), /No quote was available/)
})

test('calculates minimum received using integer math and formats the pool fee', () => {
  assert.equal(minimumReceived(10001n, 50), 9950n)
  assert.equal(formatPoolFee(500), '0.05%')
  assert.equal(formatPoolFee(3000), '0.3%')
  assert.throws(() => minimumReceived(10n, 1001), /Invalid amount/)
})
