export function parseTokenAmount(value: string, decimals: number): bigint | null {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) return null

  const normalized = value.trim()
  if (!/^\d+(?:\.\d*)?$/.test(normalized)) return null

  const [whole, fraction = ''] = normalized.split('.')
  if (fraction.length > decimals) return null

  const base = 10n ** BigInt(decimals)
  const paddedFraction = fraction.padEnd(decimals, '0')
  return BigInt(whole) * base + BigInt(paddedFraction || '0')
}

export function formatTokenAmount(value: bigint, decimals: number, maxFractionDigits = 4): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) return '0'
  if (value < 0n) return '0'

  const base = 10n ** BigInt(decimals)
  const whole = value / base
  if (decimals === 0 || maxFractionDigits <= 0) return whole.toString()

  const fraction = (value % base).toString().padStart(decimals, '0')
  const shownFraction = fraction.slice(0, Math.min(decimals, maxFractionDigits)).replace(/0+$/, '')
  return shownFraction ? `${whole}.${shownFraction}` : whole.toString()
}

export function encodeBalanceOf(account: string): `0x${string}` | null {
  if (!/^0x[\da-fA-F]{40}$/.test(account)) return null
  return `0x70a08231${account.slice(2).toLowerCase().padStart(64, '0')}`
}
