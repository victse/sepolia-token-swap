import test from 'node:test'
import assert from 'node:assert/strict'
import { buildNativeEthToTokenV4Swap, buildTokenToNativeEthV4Swap, SEPOLIA_UNIVERSAL_ROUTER } from '../src/lib/v4Swap.ts'
import { buildPermit2Approval, buildTokenApproval, readSwapAllowances, SEPOLIA_PERMIT2 } from '../src/lib/permit2.ts'

const token = '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238'

test('builds a bounded native ETH to token v4 Universal Router transaction', () => {
  const tx = buildNativeEthToTokenV4Swap({
    tokenOut: token,
    amountIn: 10n ** 15n,
    minimumAmountOut: 990_000n,
    fee: 500,
    tickSpacing: 10,
    deadline: 1_700_000_300,
    nowSeconds: 1_700_000_000,
  })
  assert.equal(tx.to, SEPOLIA_UNIVERSAL_ROUTER)
  assert.equal(tx.value, '0x38d7ea4c68000')
  assert.equal(tx.data.slice(0, 10), '0x3593564c')
  assert.equal(tx.zeroForOne, true)
  assert.equal(tx.poolKey.currency0, '0x0000000000000000000000000000000000000000')
  assert.equal(tx.poolKey.currency1, token)
  assert.equal(tx.minimumAmountOut, 990_000n)
  assert.ok(tx.data.includes('060c0f'))
  assert.ok(tx.data.includes('00000000000000000000000000000000000000000000000000000000000001f4'))
  assert.ok(tx.data.includes('0000000000000000000000000000000000000000000000000000000000000140'))
})

test('rejects unsafe amounts, output tokens, and deadlines', () => {
  const base = {
    tokenOut: token,
    amountIn: 100n,
    minimumAmountOut: 1n,
    fee: 500,
    tickSpacing: 10,
    deadline: 1_700_000_300,
    nowSeconds: 1_700_000_000,
  }
  assert.throws(() => buildNativeEthToTokenV4Swap({ ...base, minimumAmountOut: 0n }), /positive/)
  assert.throws(() => buildNativeEthToTokenV4Swap({ ...base, tokenOut: '0x0000000000000000000000000000000000000000' }), /invalid/)
  assert.throws(() => buildNativeEthToTokenV4Swap({ ...base, deadline: 1_700_000_601 }), /deadline/)
  assert.throws(() => buildNativeEthToTokenV4Swap({ ...base, deadline: 1_700_000_000 }), /deadline/)
})

test('builds the reverse USDC to native ETH v4 route with zero transaction value', () => {
  const tx = buildTokenToNativeEthV4Swap({
    tokenIn: token,
    amountIn: 1_000_000n,
    minimumAmountOut: 10n ** 15n,
    fee: 3000,
    tickSpacing: 60,
    deadline: 1_700_000_300,
    nowSeconds: 1_700_000_000,
  })
  assert.equal(tx.to, SEPOLIA_UNIVERSAL_ROUTER)
  assert.equal(tx.value, '0x0')
  assert.equal(tx.zeroForOne, false)
  assert.equal(tx.poolKey.currency0, '0x0000000000000000000000000000000000000000')
  assert.equal(tx.poolKey.currency1, token)
  assert.ok(tx.data.startsWith('0x3593564c'))
  assert.ok(tx.data.includes('060c0f'))
})

test('builds exact ERC-20 and time-limited Permit2 approval transactions', () => {
  const erc20 = buildTokenApproval(token, 1_000_000n)
  assert.equal(erc20.to, token)
  assert.equal(erc20.data.slice(0, 10), '0x095ea7b3')
  assert.equal(erc20.value, '0x0')

  const permit2 = buildPermit2Approval(token, 1_000_000n, Math.floor(Date.now() / 1000) + 1800)
  assert.equal(permit2.to, SEPOLIA_PERMIT2)
  assert.equal(permit2.data.slice(0, 10), '0x87517c45')
  assert.equal(permit2.value, '0x0')
  assert.throws(() => buildPermit2Approval(token, 1n << 160n, Math.floor(Date.now() / 1000) + 1800), /uint160/)
})

test('reads both USDC allowance layers for the connected owner and Router', async () => {
  const calls = []
  const provider = { request: async (args) => {
    calls.push(args)
    return calls.length === 1
      ? `0x${(2_000_000n).toString(16).padStart(64, '0')}`
      : `0x${(1_000_000n).toString(16).padStart(64, '0')}${(1_800_000_000n).toString(16).padStart(64, '0')}${'0'.repeat(64)}`
  } }
  const allowances = await readSwapAllowances(provider, '0x1111111111111111111111111111111111111111', token)
  assert.equal(allowances.tokenAllowance, 2_000_000n)
  assert.equal(allowances.permit2Allowance, 1_000_000n)
  assert.equal(allowances.permit2Expiration, 1_800_000_000n)
  assert.equal(calls[0].params[0].to, token)
  assert.equal(calls[1].params[0].to, SEPOLIA_PERMIT2)
})
