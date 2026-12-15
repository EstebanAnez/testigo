import type { OfferFiat } from '@/features/deal/parse-offer'

/**
 * Local currencies the Today screen can show. CoinGecko prices each one on /simple/price. All but the
 * GLOBAL_PRICE_ONLY ones also have a local exchange in the proxy's TICKER_EXCHANGES map
 * (proxy/src/config.ts) and a price history.
 */
export const MARKET_FIATS = ['ARS', 'BOB', 'BRL', 'MXN', 'CLP', 'UYU', 'EUR'] as const satisfies readonly OfferFiat[]
export type MarketFiat = (typeof MARKET_FIATS)[number]

/** CoinGecko has a worldwide price for these, but no local exchange ticker and no price history. */
const GLOBAL_PRICE_ONLY: readonly OfferFiat[] = ['BOB', 'UYU']

export function isGlobalPriceOnly(fiat: OfferFiat) {
  return GLOBAL_PRICE_ONLY.includes(fiat)
}

export const DEFAULT_FIAT: MarketFiat = 'ARS'

export function isMarketFiat(value: unknown): value is MarketFiat {
  return typeof value === 'string' && (MARKET_FIATS as readonly string[]).includes(value)
}

/** Fraction digits that read naturally for a per-dollar rate in each currency. */
export const RATE_DECIMALS: Record<OfferFiat, number> = {
  ARS: 2,
  BOB: 2,
  BRL: 3,
  CLP: 1,
  EUR: 4,
  MXN: 3,
  UYU: 2,
}

/** Fraction digits for totals (whole amounts of local money). */
export const TOTAL_DECIMALS: Record<OfferFiat, number> = {
  ARS: 0,
  BOB: 2,
  BRL: 2,
  CLP: 0,
  EUR: 2,
  MXN: 2,
  UYU: 0,
}
