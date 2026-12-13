import type { FairBand } from '@/features/market/fair-band'
import type { OfferSide } from './parse-offer'

/**
 * Verdict for an offer, from the READER's point of view. The parser reports the author's side:
 * an author who sells ("vendo") means the reader buys. Thresholds: docs/PLAN.md, "Verdict".
 */

export type Verdict = 'fair' | 'expensive' | 'too-good' | 'no-rate' | 'incomplete'
export type ReaderAction = 'buy' | 'sell'

/** Beyond the favourable edge of the band, by more than this, an offer is "too good to be true". */
export const TOO_GOOD_TOLERANCE = 0.02

export interface JudgeInput {
  /** Author's side from the parser (or corrected by the user). */
  side: OfferSide | null
  rate: number | null
  amount: number | null
  band: FairBand | null
}

export interface Judgement {
  verdict: Verdict
  readerAction: ReaderAction | null
  /** Signed: positive means worse for the reader than the nearest band edge, negative means better. 0 inside the band. */
  gapToBand: number | null
  /** Per-unit difference to the nearest band edge, in local currency (same sign convention). */
  gapToBandPerUnit: number | null
  /** Same, times the amount. */
  gapToBandTotal: number | null
  /** Offer rate relative to the CoinGecko anchor, as a fraction (rate / anchor - 1). */
  vsAnchor: number | null
  /** Offer rate relative to the local exchange median, as a fraction. */
  vsExchanges: number | null
  totalFiat: number | null
  /** Stablecoin amount, read as dollars. */
  totalUsd: number | null
}

export function readerActionFor(side: OfferSide | null): ReaderAction | null {
  if (side === 'sell') return 'buy'
  if (side === 'buy') return 'sell'
  return null
}

export function judgeOffer({ side, rate, amount, band }: JudgeInput): Judgement {
  const readerAction = readerActionFor(side)
  const totals = {
    totalFiat: rate !== null && amount !== null ? Math.round(rate * amount * 100) / 100 : null,
    totalUsd: amount,
  }
  const empty = { gapToBand: null, gapToBandPerUnit: null, gapToBandTotal: null, vsAnchor: null, vsExchanges: null }
  if (!band) return { ...empty, ...totals, readerAction, verdict: 'no-rate' }
  if (rate === null || readerAction === null) return { ...empty, ...totals, readerAction, verdict: 'incomplete' }

  const vsAnchor = band.anchor ? rate / band.anchor - 1 : null
  const vsExchanges = band.evidenceMedian ? rate / band.evidenceMedian - 1 : null

  // Distance outside the band, signed from the reader's point of view.
  let perUnit = 0
  if (rate > band.high) perUnit = readerAction === 'buy' ? rate - band.high : -(rate - band.high)
  else if (rate < band.low) perUnit = readerAction === 'buy' ? -(band.low - rate) : band.low - rate
  const edge = rate > band.high ? band.high : rate < band.low ? band.low : rate
  const gapToBand = perUnit === 0 ? 0 : perUnit / edge

  let verdict: Verdict = 'fair'
  if (gapToBand > 0) verdict = 'expensive'
  else if (gapToBand < -TOO_GOOD_TOLERANCE) verdict = 'too-good'

  return {
    gapToBand,
    gapToBandPerUnit: perUnit,
    gapToBandTotal: amount !== null ? Math.round(perUnit * amount * 100) / 100 : null,
    readerAction,
    verdict,
    vsAnchor,
    vsExchanges,
    ...totals,
  }
}
