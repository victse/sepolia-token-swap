import { encodeBalanceOf } from './amounts.ts'

export type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
  on?: (event: string, handler: (...args: unknown[]) => void) => void
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void
}

export type DiscoveredWallet = {
  id: string
  name: string
  icon?: string
  provider: EthereumProvider
}

declare global {
  interface Window {
    ethereum?: EthereumProvider & { providers?: EthereumProvider[] }
  }
}

export function discoverWallets(): Promise<DiscoveredWallet[]> {
  return new Promise((resolve) => {
    const wallets = new Map<string, DiscoveredWallet>()
    let completed = false

    const addWallet = (wallet: DiscoveredWallet) => {
      if (wallet.provider && !wallets.has(wallet.id)) wallets.set(wallet.id, wallet)
    }

    const onAnnounce = (event: Event) => {
      const detail = (event as CustomEvent<{
        info?: { uuid?: string; name?: string; icon?: string }
        provider?: EthereumProvider
      }>).detail
      if (!detail?.provider) return
      addWallet({
        id: detail.info?.uuid || `eip6963-${detail.info?.name || 'wallet'}`,
        name: detail.info?.name || 'Browser wallet',
        icon: detail.info?.icon,
        provider: detail.provider,
      })
    }

    const finish = () => {
      if (completed) return
      completed = true
      window.removeEventListener('eip6963:announceProvider', onAnnounce as EventListener)
      resolve([...wallets.values()])
    }

    window.addEventListener('eip6963:announceProvider', onAnnounce as EventListener)
    const injected = window.ethereum
    const fallbacks = injected?.providers?.length ? injected.providers : injected ? [injected] : []
    fallbacks.forEach((provider, index) => addWallet({
      id: `injected-${index}`,
      name: fallbacks.length > 1 ? `Injected wallet ${index + 1}` : 'Browser wallet',
      provider,
    }))

    window.dispatchEvent(new Event('eip6963:requestProvider'))
    window.setTimeout(finish, 250)
  })
}

export async function getTokenBalance(provider: EthereumProvider, tokenAddress: string, account: string): Promise<bigint> {
  const calldata = encodeBalanceOf(account)
  if (!calldata || !/^0x[\da-fA-F]{40}$/.test(tokenAddress)) throw new Error('Wallet balance request contains an invalid address.')
  const result = await provider.request({
    method: 'eth_call',
    params: [{ to: tokenAddress, data: calldata }, 'latest'],
  })
  if (typeof result !== 'string' || !/^0x[\da-fA-F]+$/.test(result)) throw new Error('Wallet returned an invalid token balance.')
  return BigInt(result)
}

export async function getNativeBalance(provider: EthereumProvider, account: string): Promise<bigint> {
  if (!/^0x[\da-fA-F]{40}$/.test(account)) throw new Error('Wallet balance request contains an invalid account address.')
  const result = await provider.request({ method: 'eth_getBalance', params: [account, 'latest'] })
  if (typeof result !== 'string' || !/^0x[\da-fA-F]+$/.test(result)) throw new Error('Wallet returned an invalid ETH balance.')
  return BigInt(result)
}
