/**
 * Dollar peg guard: USDT and USDC are meant to be worth $1 everywhere. When CoinGecko's worldwide
 * price drifts more than 1% from that, the screens say so; it never changes a verdict.
 */

/** How far from $1 a coin may trade before it is called out, as a fraction. */
export const PEG_TOLERANCE = 0.01

export type PegStatus = 'on' | 'off'

/** null when CoinGecko's dollar price is missing or unusable: then nothing is said about the peg. */
export function pegStatus(priceUsd: number | null | undefined): PegStatus | null {
  if (typeof priceUsd !== 'number' || !Number.isFinite(priceUsd) || priceUsd <= 0) return null
  // Rounded so that float noise at exactly 1% (1.01 - 1 = 0.010000000000000009) does not count as more.
  return Number(Math.abs(priceUsd - 1).toFixed(6)) > PEG_TOLERANCE ? 'off' : 'on'
}
