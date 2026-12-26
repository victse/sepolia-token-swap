import type { EthereumProvider } from './wallet'
import type { V4SwapTransaction } from './v4Swap'

export type WalletCall = { to: `0x${string}`; data: `0x${string}`; value: `0x${string}` }

export type PreparedSwap = { gasEstimate: bigint }

function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^0x[\da-fA-F]+$/.test(value)
}

export async function prepareNativeSwap(
  provider: EthereumProvider,
  account: string,
  transaction: WalletCall,
): Promise<PreparedSwap> {
  const request = {
    from: account,
    to: transaction.to,
    data: transaction.data,
    value: transaction.value,
  }
  await provider.request({ method: 'eth_call', params: [request, 'latest'] })
  const estimate = await provider.request({ method: 'eth_estimateGas', params: [request] })
  if (!isHex(estimate) || BigInt(estimate) === 0n) throw new Error('Wallet RPC returned an invalid gas estimate.')
  return { gasEstimate: BigInt(estimate) }
}

export async function submitNativeSwap(
  provider: EthereumProvider,
  account: string,
  transaction: V4SwapTransaction,
): Promise<string> {
  return submitWalletTransaction(provider, account, transaction)
}

export async function submitWalletTransaction(
  provider: EthereumProvider,
  account: string,
  transaction: WalletCall,
): Promise<string> {
  const chain = await provider.request({ method: 'eth_chainId' })
  if (typeof chain !== 'string' || chain.toLowerCase() !== '0xaa36a7') {
    throw new Error('Wallet network changed. Switch back to Sepolia and review the swap again.')
  }
  const accounts = await provider.request({ method: 'eth_accounts' })
  if (!Array.isArray(accounts) || typeof accounts[0] !== 'string' || accounts[0].toLowerCase() !== account.toLowerCase()) {
    throw new Error('Wallet account changed. Reconnect and review the swap again.')
  }
  const hash = await provider.request({
    method: 'eth_sendTransaction',
    params: [{ from: account, to: transaction.to, data: transaction.data, value: transaction.value }],
  })
  if (typeof hash !== 'string' || !/^0x[\da-fA-F]{64}$/.test(hash)) throw new Error('Wallet returned an invalid transaction hash.')
  return hash
}

export async function waitForTransactionReceipt(
  provider: EthereumProvider,
  hash: string,
  options: { intervalMs?: number; timeoutMs?: number } = {},
): Promise<{ status: 'success' | 'reverted' }> {
  const intervalMs = options.intervalMs ?? 2_000
  const timeoutMs = options.timeoutMs ?? 180_000
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const receipt = await provider.request({ method: 'eth_getTransactionReceipt', params: [hash] })
    if (receipt && typeof receipt === 'object' && 'status' in receipt) {
      const status = receipt.status
      if (status === '0x1' || status === 1 || status === 1n) return { status: 'success' }
      if (status === '0x0' || status === 0 || status === 0n) return { status: 'reverted' }
      throw new Error('Sepolia returned an invalid transaction receipt status.')
    }
    await new Promise((resolve) => window.setTimeout(resolve, intervalMs))
  }
  throw new Error('Transaction is still pending. Check its status on Sepolia Etherscan.')
}
