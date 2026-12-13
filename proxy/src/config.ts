/** Coins the proxy serves, keyed by CoinGecko coin id, with the symbol their tickers use. */
export const COINS = {
  tether: { symbol: 'USDT' },
  'usd-coin': { symbol: 'USDC' },
} as const

export type CoinId = keyof typeof COINS

/**
 * Exchanges queried for local fiat tickers, per vs currency.
 *
 * Why a list: /coins/{id}/tickers is ordered by volume and tether has thousands of tickers, so the
 * ARS pairs sit many pages deep. Filtering by exchange_ids and paging each exchange is far
 * cheaper. Ids come from /exchanges/list; only exchanges CoinGecko tracks can appear here.
 * Re-check with scripts/discover-exchanges.ts when adding a currency.
 */
export const TICKER_EXCHANGES: Record<string, readonly string[]> = {
  ars: ['binance', 'bitso', 'okex', 'bybit_spot'],
}

/** Upper bound of ticker pages fetched per exchange (100 tickers per page). */
export const MAX_TICKER_PAGES_PER_EXCHANGE = 3

export const CACHE_TTL_MS = 60_000
export const SUPPORTED_VS_TTL_MS = 24 * 60 * 60 * 1000

/** Lets Vercel's CDN cache successful responses too. */
export const CDN_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=120'
