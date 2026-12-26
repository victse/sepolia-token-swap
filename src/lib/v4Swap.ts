export const SEPOLIA_UNIVERSAL_ROUTER = '0x7e4f6c5e954da5c61b3423d81e2277431ac043f3'
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'
const EXECUTE_WITH_DEADLINE_SELECTOR = '3593564c'

export type V4PoolKey = {
  currency0: string
  currency1: string
  fee: number
  tickSpacing: number
  hooks: string
}

export type V4SwapTransaction = {
  to: `0x${string}`
  data: `0x${string}`
  value: `0x${string}`
  deadline: number
  amountIn: bigint
  minimumAmountOut: bigint
  poolKey: V4PoolKey
  zeroForOne: boolean
}

function word(value: bigint | number, bits = 256): string {
  const integer = typeof value === 'number' ? BigInt(value) : value
  if (integer < 0n || integer >= (1n << BigInt(bits))) throw new Error(`Value does not fit uint${bits}.`)
  return integer.toString(16).padStart(64, '0')
}

function addressWord(address: string): string {
  if (!/^0x[\da-fA-F]{40}$/.test(address)) throw new Error('Invalid address in swap transaction.')
  return address.slice(2).toLowerCase().padStart(64, '0')
}

function padBytes(hex: string): string {
  const raw = hex.startsWith('0x') ? hex.slice(2) : hex
  if (raw.length % 2 !== 0 || !/^[\da-fA-F]*$/.test(raw)) throw new Error('Invalid ABI bytes value.')
  return raw.toLowerCase().padEnd(Math.ceil(raw.length / 64) * 64, '0')
}

function encodeBytes(hex: string): string {
  const raw = hex.startsWith('0x') ? hex.slice(2) : hex
  if (raw.length % 2 !== 0 || !/^[\da-fA-F]*$/.test(raw)) throw new Error('Invalid ABI bytes value.')
  return word(raw.length / 2) + padBytes(raw)
}

function encodeBytesArray(values: string[]): string {
  const encoded = values.map(encodeBytes)
  let nextOffset = values.length * 32
  const offsets: string[] = []
  for (const value of encoded) {
    offsets.push(word(nextOffset))
    nextOffset += value.length / 2
  }
  return word(values.length) + offsets.join('') + encoded.join('')
}

function encodeV4Actions(params: string[]): string {
  const actions = encodeBytes('0x060c0f')
  const encodedParams = encodeBytesArray(params)
  return word(64) + word(64 + actions.length / 2) + actions + encodedParams
}

export function buildNativeEthToTokenV4Swap(input: {
  tokenOut: string
  amountIn: bigint
  minimumAmountOut: bigint
  fee: number
  tickSpacing: number
  deadline: number
  nowSeconds?: number
}): V4SwapTransaction {
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000)
  if (!/^0x[\da-fA-F]{40}$/.test(input.tokenOut) || input.tokenOut.toLowerCase() === ZERO_ADDRESS) {
    throw new Error('Swap output token address is invalid.')
  }
  if (input.amountIn <= 0n || input.minimumAmountOut <= 0n) throw new Error('Swap amounts must be positive.')
  if (input.fee < 0 || input.fee > 1_000_000 || !Number.isInteger(input.fee)) throw new Error('Pool fee is invalid.')
  if (input.tickSpacing <= 0 || input.tickSpacing > 0x7fffff || !Number.isInteger(input.tickSpacing)) {
    throw new Error('Pool tick spacing is invalid.')
  }
  if (!Number.isSafeInteger(input.deadline) || input.deadline <= now || input.deadline > now + 600) {
    throw new Error('Swap deadline must be within the next ten minutes.')
  }

  const poolKey: V4PoolKey = {
    currency0: ZERO_ADDRESS,
    currency1: input.tokenOut.toLowerCase(),
    fee: input.fee,
    tickSpacing: input.tickSpacing,
    hooks: ZERO_ADDRESS,
  }

  // IV4Router.ExactInputSingleParams includes minHopPriceX36 in Router 2.1.2.
  const singleSwap = word(32)
    + addressWord(poolKey.currency0)
    + addressWord(poolKey.currency1)
    + word(poolKey.fee, 24)
    + word(poolKey.tickSpacing, 24)
    + addressWord(poolKey.hooks)
    + word(1, 8) // zeroForOne
    + word(input.amountIn, 128)
    + word(input.minimumAmountOut, 128)
    + word(0) // minHopPriceX36 disabled, amountOutMinimum remains enforced
    + word(10 * 32)
    + word(0) // empty hookData

  const settleAll = addressWord(poolKey.currency0) + word(input.amountIn)
  const takeAll = addressWord(poolKey.currency1) + word(input.minimumAmountOut)
  const routerInput = encodeV4Actions([`0x${singleSwap}`, `0x${settleAll}`, `0x${takeAll}`])
  const commands = encodeBytes('0x10')
  const encodedInputs = encodeBytesArray([`0x${routerInput}`])
  const headSize = 3 * 32
  const executeData = EXECUTE_WITH_DEADLINE_SELECTOR
    + word(headSize)
    + word(headSize + commands.length / 2)
    + word(input.deadline)
    + commands
    + encodedInputs

  return {
    to: SEPOLIA_UNIVERSAL_ROUTER,
    data: `0x${executeData}`,
    value: `0x${input.amountIn.toString(16)}`,
    deadline: input.deadline,
    amountIn: input.amountIn,
    minimumAmountOut: input.minimumAmountOut,
    poolKey,
    zeroForOne: true,
  }
}

export function buildTokenToNativeEthV4Swap(input: {
  tokenIn: string
  amountIn: bigint
  minimumAmountOut: bigint
  fee: number
  tickSpacing: number
  deadline: number
  nowSeconds?: number
}): V4SwapTransaction {
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000)
  if (!/^0x[\da-fA-F]{40}$/.test(input.tokenIn) || input.tokenIn.toLowerCase() === ZERO_ADDRESS) {
    throw new Error('Swap input token address is invalid.')
  }
  if (input.amountIn <= 0n || input.minimumAmountOut <= 0n) throw new Error('Swap amounts must be positive.')
  if (input.fee < 0 || input.fee > 1_000_000 || !Number.isInteger(input.fee)) throw new Error('Pool fee is invalid.')
  if (input.tickSpacing <= 0 || input.tickSpacing > 0x7fffff || !Number.isInteger(input.tickSpacing)) {
    throw new Error('Pool tick spacing is invalid.')
  }
  if (!Number.isSafeInteger(input.deadline) || input.deadline <= now || input.deadline > now + 600) {
    throw new Error('Swap deadline must be within the next ten minutes.')
  }

  const poolKey: V4PoolKey = {
    currency0: ZERO_ADDRESS,
    currency1: input.tokenIn.toLowerCase(),
    fee: input.fee,
    tickSpacing: input.tickSpacing,
    hooks: ZERO_ADDRESS,
  }

  const singleSwap = word(32)
    + addressWord(poolKey.currency0)
    + addressWord(poolKey.currency1)
    + word(poolKey.fee, 24)
    + word(poolKey.tickSpacing, 24)
    + addressWord(poolKey.hooks)
    + word(0, 8) // token1 to token0
    + word(input.amountIn, 128)
    + word(input.minimumAmountOut, 128)
    + word(0) // minHopPriceX36 disabled, amountOutMinimum remains enforced
    + word(10 * 32)
    + word(0) // empty hookData

  const settleAll = addressWord(poolKey.currency1) + word(input.amountIn)
  const takeAll = addressWord(poolKey.currency0) + word(input.minimumAmountOut)
  const routerInput = encodeV4Actions([`0x${singleSwap}`, `0x${settleAll}`, `0x${takeAll}`])
  const commands = encodeBytes('0x10')
  const encodedInputs = encodeBytesArray([`0x${routerInput}`])
  const headSize = 3 * 32
  const executeData = EXECUTE_WITH_DEADLINE_SELECTOR
    + word(headSize)
    + word(headSize + commands.length / 2)
    + word(input.deadline)
    + commands
    + encodedInputs

  return {
    to: SEPOLIA_UNIVERSAL_ROUTER,
    data: `0x${executeData}`,
    value: '0x0',
    deadline: input.deadline,
    amountIn: input.amountIn,
    minimumAmountOut: input.minimumAmountOut,
    poolKey,
    zeroForOne: false,
  }
}
