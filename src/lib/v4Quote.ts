import type { EthereumProvider } from './wallet'

export const SEPOLIA_V4_QUOTER = '0x68afa8b853caa7a2d40b0f6aee5c4dbc147c8244'
const QUOTE_EXACT_INPUT_SINGLE_SELECTOR = 'aa9d21cb'

export const STANDARD_V4_FEES = [
  { fee: 100, tickSpacing: 1 },
  { fee: 500, tickSpacing: 10 },
  { fee: 3000, tickSpacing: 60 },
  { fee: 10000, tickSpacing: 200 },
] as const

export type V4Quote = {
  amountOut: bigint
  gasEstimate: bigint
  fee: number
  tickSpacing: number
}

function addressWord(address: string): string {
  if (!/^0x[\da-fA-F]{40}$/.test(address)) throw new Error('Invalid pool token address.')
  return address.slice(2).toLowerCase().padStart(64, '0')
}

function uintWord(value: bigint | number, bits = 256): string {
  const integer = typeof value === 'number' ? BigInt(value) : value
  if (integer < 0n || integer >= (1n << BigInt(bits))) throw new Error(`Value does not fit uint${bits}.`)
  return integer.toString(16).padStart(64, '0')
}

export function encodeV4ExactInputSingle(
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint,
  fee: number,
  tickSpacing: number,
): `0x${string}` {
  if (tokenIn.toLowerCase() === tokenOut.toLowerCase()) throw new Error('Swap tokens must be different.')
  if (tickSpacing <= 0 || tickSpacing > 0x7fffff) throw new Error('Invalid tick spacing.')
  if (amountIn <= 0n) throw new Error('Input amount must be positive.')

  const [currency0, currency1] = tokenIn.toLowerCase() < tokenOut.toLowerCase()
    ? [tokenIn, tokenOut]
    : [tokenOut, tokenIn]
  const zeroForOne = tokenIn.toLowerCase() === currency0.toLowerCase()

  // ABI encoding for quoteExactInputSingle((PoolKey,bool,uint128,bytes)).
  // hookData is empty because this app only quotes standard no-hook pools.
  const tupleHead = [
    addressWord(currency0),
    addressWord(currency1),
    uintWord(fee, 24),
    uintWord(tickSpacing),
    uintWord(0),
    uintWord(zeroForOne ? 1 : 0, 8),
    uintWord(amountIn, 128),
    uintWord(8 * 32),
  ].join('')
  const data = QUOTE_EXACT_INPUT_SINGLE_SELECTOR
    + uintWord(32)
    + tupleHead
    + uintWord(0)
  return `0x${data}`
}

function decodeQuoteResult(value: unknown): { amountOut: bigint; gasEstimate: bigint } {
  if (typeof value !== 'string' || !/^0x[\da-fA-F]{128}$/.test(value)) {
    throw new Error('The v4 Quoter returned an invalid response.')
  }
  return {
    amountOut: BigInt(`0x${value.slice(2, 66)}`),
    gasEstimate: BigInt(`0x${value.slice(66, 130)}`),
  }
}

export async function quoteV4ExactInput(
  provider: EthereumProvider,
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint,
): Promise<V4Quote> {
  const attempts = await Promise.all(STANDARD_V4_FEES.map(async (pool) => {
    try {
      const result = await provider.request({
        method: 'eth_call',
        params: [{
          to: SEPOLIA_V4_QUOTER,
          data: encodeV4ExactInputSingle(tokenIn, tokenOut, amountIn, pool.fee, pool.tickSpacing),
        }, 'latest'],
      })
      const decoded = decodeQuoteResult(result)
      if (decoded.amountOut === 0n) return null
      return { ...decoded, fee: Number(pool.fee), tickSpacing: Number(pool.tickSpacing) }
    } catch {
      return null
    }
  }))

  const quotes = attempts.filter((quote): quote is V4Quote => quote !== null)
  quotes.sort((left, right) => left.amountOut === right.amountOut
    ? (left.gasEstimate < right.gasEstimate ? -1 : left.gasEstimate > right.gasEstimate ? 1 : 0)
    : (left.amountOut > right.amountOut ? -1 : 1))
  const best = quotes[0]
  if (!best) throw new Error('No quote was available from the supported standard v4 pools.')
  return best
}

export function minimumReceived(amountOut: bigint, slippageBps = 50): bigint {
  if (amountOut < 0n || !Number.isInteger(slippageBps) || slippageBps < 0 || slippageBps > 1000) {
    throw new Error('Invalid amount or slippage tolerance.')
  }
  return amountOut * BigInt(10000 - slippageBps) / 10000n
}

export function formatPoolFee(fee: number): string {
  return `${(fee / 10000).toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}%`
}
