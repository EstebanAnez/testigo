import { computeFairBand, type FairBand } from '@/features/market/fair-band'
import type { RateData, TickersData } from '@/utils/proxy-client'

export type CoinId = 'tether' | 'usd-coin'

export interface ExchangeQuote {
  exchange: string
  exchangeId: string
  price: number
  volumeUsd: number | null
  lastTradedAt: string | null
}

export interface CoinMarket {
  coin: CoinId
  anchor: number | null
  change24h: number | null
  /** CoinGecko's worldwide price in US dollars, for the $1 peg check. */
  priceUsd: number | null
  quotes: ExchangeQuote[]
  /** Exchanges the proxy asked that returned no usable price for this pair. */
  silentExchanges: string[]
  band: FairBand | null
}

/**
 * One quote per exchange: the proxy already filters and sorts tickers by USD
 * volume, so the first row per exchange is its main market for the pair.
 */
export function quotesByExchange(tickers: TickersData | undefined): ExchangeQuote[] {
  if (!tickers) return []
  const seen = new Set<string>()
  const quotes: ExchangeQuote[] = []
  for (const row of tickers.tickers) {
    if (seen.has(row.exchangeId)) continue
    seen.add(row.exchangeId)
    quotes.push({
      exchange: row.exchange,
      exchangeId: row.exchangeId,
      lastTradedAt: row.lastTradedAt,
      price: row.price,
      volumeUsd: row.volumeUsd,
    })
  }
  return quotes
}

export function summarizeCoin(coin: CoinId, rate: RateData | undefined, tickers: TickersData | undefined): CoinMarket {
  const entry = rate?.prices[coin]
  const anchor = entry && Number.isFinite(entry.price) && entry.price > 0 ? entry.price : null
  const quotes = quotesByExchange(tickers)
  const reporting = new Set(quotes.map((quote) => quote.exchangeId))
  return {
    anchor,
    band: computeFairBand({ anchor, evidence: quotes.map((quote) => quote.price) }),
    change24h: entry?.change24h ?? null,
    coin,
    priceUsd: entry?.priceUsd ?? null,
    quotes,
    silentExchanges: (tickers?.exchangesQueried ?? []).filter((id) => !reporting.has(id)),
  }
}

/** Down-sample a price series to at most `max` points, keeping the first and last. */
export function downsample(points: readonly [number, number][], max: number): [number, number][] {
  if (points.length <= max || max < 2) return points.slice()
  const step = (points.length - 1) / (max - 1)
  const out: [number, number][] = []
  for (let index = 0; index < max; index++) {
    out.push(points[Math.round(index * step)]!)
  }
  return out
}
