import type { OfferFiat } from '@/features/deal/parse-offer'

/**
 * Local currencies the Today screen can show. Each one is in CoinGecko's
 * /simple/supported_vs_currencies and has at least one local exchange in the
 * proxy's TICKER_EXCHANGES map (proxy/src/config.ts). BOB is parsed in offers
 * but CoinGecko has no BOB price, so it is not offered here.
 */
export const MARKET_FIATS = ['ARS', 'BRL', 'MXN', 'CLP', 'EUR'] as const satisfies readonly OfferFiat[]
export type MarketFiat = (typeof MARKET_FIATS)[number]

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
}

/** Fraction digits for totals (whole amounts of local money). */
export const TOTAL_DECIMALS: Record<OfferFiat, number> = {
  ARS: 0,
  BOB: 2,
  BRL: 2,
  CLP: 0,
  EUR: 2,
  MXN: 2,
}
