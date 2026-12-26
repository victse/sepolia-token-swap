import { SEPOLIA_UNIVERSAL_ROUTER } from './v4Swap.ts'
import type { EthereumProvider } from './wallet'

export const SEPOLIA_PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3'
const ERC20_ALLOWANCE_SELECTOR = 'dd62ed3e'
const ERC20_APPROVE_SELECTOR = '095ea7b3'
const PERMIT2_ALLOWANCE_SELECTOR = '927da105'
const PERMIT2_APPROVE_SELECTOR = '87517c45'

export type AllowanceState = {
  tokenAllowance: bigint
  permit2Allowance: bigint
  permit2Expiration: bigint
}

export type ApprovalTransaction = { to: `0x${string}`; data: `0x${string}`; value: '0x0' }

function addressWord(address: string): string {
  if (!/^0x[\da-fA-F]{40}$/.test(address)) throw new Error('Invalid approval address.')
  return address.slice(2).toLowerCase().padStart(64, '0')
}

function uintWord(value: bigint, bits = 256): string {
  if (value < 0n || value >= (1n << BigInt(bits))) throw new Error(`Approval value does not fit uint${bits}.`)
  return value.toString(16).padStart(64, '0')
}

function readWord(response: unknown, index: number): bigint {
  if (typeof response !== 'string' || !/^0x[\da-fA-F]+$/.test(response)) throw new Error('Invalid allowance response from Sepolia.')
  const raw = response.slice(2)
  const start = index * 64
  if (raw.length < start + 64) throw new Error('Allowance response was incomplete.')
  return BigInt(`0x${raw.slice(start, start + 64)}`)
}

export async function readSwapAllowances(
  provider: EthereumProvider,
  account: string,
  token: string,
): Promise<AllowanceState> {
  const erc20 = await provider.request({
    method: 'eth_call',
    params: [{ to: token, data: `0x${ERC20_ALLOWANCE_SELECTOR}${addressWord(account)}${addressWord(SEPOLIA_PERMIT2)}` }, 'latest'],
  })
  const permit2 = await provider.request({
    method: 'eth_call',
    params: [{
      to: SEPOLIA_PERMIT2,
      data: `0x${PERMIT2_ALLOWANCE_SELECTOR}${addressWord(account)}${addressWord(token)}${addressWord(SEPOLIA_UNIVERSAL_ROUTER)}`,
    }, 'latest'],
  })
  return { tokenAllowance: readWord(erc20, 0), permit2Allowance: readWord(permit2, 0), permit2Expiration: readWord(permit2, 1) }
}

export function buildTokenApproval(token: string, amount: bigint): ApprovalTransaction {
  if (amount <= 0n) throw new Error('Approval amount must be positive.')
  return {
    to: token as `0x${string}`,
    data: `0x${ERC20_APPROVE_SELECTOR}${addressWord(SEPOLIA_PERMIT2)}${uintWord(amount)}`,
    value: '0x0',
  }
}

export function buildPermit2Approval(token: string, amount: bigint, expiration: number): ApprovalTransaction {
  if (amount <= 0n || !Number.isSafeInteger(expiration) || expiration <= Math.floor(Date.now() / 1000)) {
    throw new Error('Permit2 approval amount or expiry is invalid.')
  }
  return {
    to: SEPOLIA_PERMIT2,
    data: `0x${PERMIT2_APPROVE_SELECTOR}${addressWord(token)}${addressWord(SEPOLIA_UNIVERSAL_ROUTER)}${uintWord(amount, 160)}${uintWord(BigInt(expiration), 48)}`,
    value: '0x0',
  }
}
