/**
 * Fair band for a stablecoin in a local currency.
 *
 * Anchor: CoinGecko's aggregated price (/simple/price). Evidence: filtered local exchange tickers.
 * The band always contains both, and widens when few exchanges report. See docs/DECISIONS.md,
 * "Fair rate = CoinGecko anchor plus local exchange evidence".
 */

export interface FairBandInput {
  /** CoinGecko aggregated price in the local currency, or null when unavailable. */
  anchor: number | null
  /** Prices from the filtered local exchange tickers (one per exchange). */
  evidence: readonly number[]
}

export interface FairBand {
  low: number
  high: number
  anchor: number | null
  evidenceCount: number
  evidenceMin: number | null
  evidenceMax: number | null
  evidenceMedian: number | null
  /** Margin applied on each side, as a fraction (0.015 = 1.5%). */
  margin: number
  /** How far the local exchange median sits from the anchor, as a fraction; null without both. */
  premium: number | null
}

export const MARGIN_STRONG_EVIDENCE = 0.015
export const MARGIN_THIN_EVIDENCE = 0.025
export const MARGIN_NO_EVIDENCE = 0.04

export function marginFor(evidenceCount: number) {
  if (evidenceCount >= 3) return MARGIN_STRONG_EVIDENCE
  if (evidenceCount >= 1) return MARGIN_THIN_EVIDENCE
  return MARGIN_NO_EVIDENCE
}

export function computeFairBand({ anchor, evidence }: FairBandInput): FairBand | null {
  const prices = evidence.filter((price) => Number.isFinite(price) && price > 0).sort((a, b) => a - b)
  const validAnchor = anchor !== null && Number.isFinite(anchor) && anchor > 0 ? anchor : null
  if (validAnchor === null && prices.length === 0) return null

  const evidenceMin = prices.length ? prices[0]! : null
  const evidenceMax = prices.length ? prices[prices.length - 1]! : null
  const evidenceMedian = prices.length ? median(prices) : null
  const margin = marginFor(prices.length)
  const lowBase = Math.min(...[validAnchor, evidenceMin].filter((value): value is number => value !== null))
  const highBase = Math.max(...[validAnchor, evidenceMax].filter((value): value is number => value !== null))

  return {
    anchor: validAnchor,
    evidenceCount: prices.length,
    evidenceMax,
    evidenceMedian,
    evidenceMin,
    high: highBase * (1 + margin),
    low: lowBase * (1 - margin),
    margin,
    premium: validAnchor !== null && evidenceMedian !== null ? evidenceMedian / validAnchor - 1 : null,
  }
}

function median(sorted: readonly number[]) {
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}
