/** Coins the proxy serves, keyed by CoinGecko coin id, with the symbol their tickers use. */
export const COINS = {
  tether: { symbol: 'USDT' },
  'usd-coin': { symbol: 'USDC' },
} as const

export type CoinId = keyof typeof COINS

/**
 * Exchanges queried for local fiat tickers, per vs currency.
 *
 * Why a list: /coins/{id}/tickers is ordered by volume and tether has thousands of tickers, so local
 * fiat pairs sit pages deep. Filtering by exchange_ids and paging each exchange is far cheaper.
 * Verified with the paid API on 2026-12-13 (USDT and USDC, first 5 pages per exchange):
 *   ARS: binance (USDT p2, USDC p1), bitso (USDT p1). OKX, Bybit, KuCoin, HTX, Gate, Bitget and MEXC have none.
 *   BRL: binance, foxbit. MXN: binance, bitso. CLP: buda. EUR: kraken, bitstamp.
 * COP, PEN, BOB, VES, PYG and UYU are not CoinGecko vs currencies.
 */
export const TICKER_EXCHANGES: Record<string, readonly string[]> = {
  ars: ['binance', 'bitso'],
  brl: ['binance', 'foxbit'],
  clp: ['buda'],
  eur: ['kraken', 'bitstamp'],
  mxn: ['binance', 'bitso'],
}

/** Upper bound of ticker pages fetched per exchange (100 tickers per page). Local fiat pairs were found by page 2. */
export const MAX_TICKER_PAGES_PER_EXCHANGE = 4

export const CACHE_TTL_MS = 60_000
export const SUPPORTED_VS_TTL_MS = 24 * 60 * 60 * 1000

/** Lets Vercel's CDN cache successful responses too. */
export const CDN_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=120'
