import { judgeOffer, type Judgement } from '@/features/deal/judge-offer'
import { parseLocaleNumber, type OfferAsset, type OfferFiat, type OfferSide, type ParsedOffer } from '@/features/deal/parse-offer'
import type { FairBand } from '@/features/market/fair-band'

/** Fields the user changed by hand. `undefined` means "use what the parser read". */
export interface DealOverrides {
  side?: OfferSide | null
  asset?: OfferAsset
  fiat?: OfferFiat
  amountText?: string
  rateText?: string
}

export interface DealFields {
  side: OfferSide | null
  asset: OfferAsset
  fiat: OfferFiat
  amount: number | null
  rate: number | null
}

/** What the screen should say, in priority order. */
export type DealStatus = 'needs-market' | 'needs-rate' | 'needs-side' | 'judged'

function numberFromText(text: string | undefined, fallback: number | null) {
  if (text === undefined) return fallback
  const trimmed = text.trim()
  if (!trimmed) return null
  const value = parseLocaleNumber(trimmed)
  return Number.isFinite(value) && value > 0 ? value : null
}

export function mergeFields(parsed: ParsedOffer, overrides: DealOverrides, defaultFiat: OfferFiat): DealFields {
  return {
    amount: numberFromText(overrides.amountText, parsed.amount),
    asset: overrides.asset ?? parsed.asset ?? 'USDT',
    fiat: overrides.fiat ?? parsed.fiat ?? defaultFiat,
    rate: numberFromText(overrides.rateText, parsed.rate),
    side: overrides.side !== undefined ? overrides.side : parsed.side,
  }
}

export function dealStatus(fields: DealFields, band: FairBand | null): DealStatus {
  if (fields.rate === null) return 'needs-rate'
  if (!band) return 'needs-market'
  if (fields.side === null) return 'needs-side'
  return 'judged'
}

export function evaluateDeal(fields: DealFields, band: FairBand | null): { status: DealStatus; judgement: Judgement } {
  return {
    judgement: judgeOffer({ amount: fields.amount, band, rate: fields.rate, side: fields.side }),
    status: dealStatus(fields, band),
  }
}

/** Plain number for an editable field, no thousands separators so it round-trips through parseLocaleNumber. */
export function editableNumber(value: number | null, locale: 'es' | 'en') {
  if (value === null) return ''
  let text = String(Math.round(value * 10_000) / 10_000)
  // "5.765" would read back as 5765 (a lone separator before 3 digits is a thousands separator),
  // so pad three decimals to four: "5.7650".
  if (/\.\d{3}$/.test(text)) text += '0'
  return locale === 'es' ? text.replace('.', ',') : text
}
