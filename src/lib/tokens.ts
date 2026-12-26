export const SEPOLIA_CHAIN_ID = '0xaa36a7'
export const SEPOLIA_CHAIN_ID_DECIMAL = 11155111

export type Token = {
  address: `0x${string}`
  symbol: string
  name: string
  decimals: number
  mark: string
  color: 'violet' | 'green'
  isNative?: boolean
}

export const TOKENS = [
  {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Sepolia Ether',
    decimals: 18,
    mark: 'Ξ',
    color: 'violet',
    isNative: true,
  },
  {
    address: '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238',
    symbol: 'USDC',
    name: 'USD Coin (Sepolia)',
    decimals: 6,
    mark: '$',
    color: 'green',
  },
] as const satisfies readonly Token[]
