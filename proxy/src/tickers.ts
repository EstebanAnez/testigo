import { percentile, summarize, type Summary } from './stats.js'

/** The subset of a /coins/{id}/tickers item that Testigo reads. */
export interface UpstreamTicker {
  base: string
  target: string
  market: { name: string; identifier: string }
  last: number | null
  volume: number | null
  converted_volume?: { usd?: number | null } | null
  trust_score: string | null
  last_traded_at: string | null
  is_anomaly: boolean
  is_stale: boolean
}

export interface TickerRow {
  exchange: string
  exchangeId: string
  base: string
  target: string
  price: number
  volume: number
  volumeUsd: number | null
  trustScore: string | null
  lastTradedAt: string | null
}

export type ExclusionReason =
  | 'wrongPair'
  | 'upstreamStale'
  | 'upstreamAnomaly'
  | 'noPrice'
  | 'oldTrade'
  | 'outlier'
  | 'duplicate'

export interface FilterOptions {
  /** Base symbol to keep, e.g. USDT. Case-insensitive. */
  base: string
  /** Target currency to keep, e.g. ARS. Case-insensitive. */
  target: string
  now: Date
  /** Trades older than this are treated as stale even if CoinGecko has not flagged them. */
  maxTradeAgeMs: number
  /**
   * Tukey fence multiplier: prices outside [p25 - k*IQR, p75 + k*IQR] are dropped as outliers,
   * plus a relative floor so a perfectly flat market does not drop a ticker 0.1% away.
   */
  iqrMultiplier: number
  minRelativeBand: number
}

export const DEFAULT_FILTER: Omit<FilterOptions, 'base' | 'target' | 'now'> = {
  iqrMultiplier: 3,
  maxTradeAgeMs: 24 * 60 * 60 * 1000,
  minRelativeBand: 0.02,
}

export interface FilterResult {
  tickers: TickerRow[]
  stats: Summary | null
  excluded: Record<ExclusionReason, number>
}

export function filterTickers(upstream: readonly UpstreamTicker[], options: FilterOptions): FilterResult {
  const excluded: Record<ExclusionReason, number> = {
    duplicate: 0,
    noPrice: 0,
    oldTrade: 0,
    outlier: 0,
    upstreamAnomaly: 0,
    upstreamStale: 0,
    wrongPair: 0,
  }
  const base = options.base.toUpperCase()
  const target = options.target.toUpperCase()
  const seen = new Set<string>()
  const candidates: TickerRow[] = []

  for (const ticker of upstream) {
    if (ticker.base.toUpperCase() !== base || ticker.target.toUpperCase() !== target) {
      excluded.wrongPair++
      continue
    }
    if (ticker.is_stale) {
      excluded.upstreamStale++
      continue
    }
    if (ticker.is_anomaly) {
      excluded.upstreamAnomaly++
      continue
    }
    if (typeof ticker.last !== 'number' || !Number.isFinite(ticker.last) || ticker.last <= 0) {
      excluded.noPrice++
      continue
    }
    const tradedAt = ticker.last_traded_at ? Date.parse(ticker.last_traded_at) : Number.NaN
    if (!Number.isFinite(tradedAt) || options.now.getTime() - tradedAt > options.maxTradeAgeMs) {
      excluded.oldTrade++
      continue
    }
    // Paging can return the same market twice when the order shifts between requests.
    const key = `${ticker.market.identifier}:${base}:${target}`
    if (seen.has(key)) {
      excluded.duplicate++
      continue
    }
    seen.add(key)
    candidates.push({
      base,
      exchange: ticker.market.name,
      exchangeId: ticker.market.identifier,
      lastTradedAt: ticker.last_traded_at,
      price: ticker.last,
      target,
      trustScore: ticker.trust_score,
      volume: ticker.volume ?? 0,
      volumeUsd: ticker.converted_volume?.usd ?? null,
    })
  }

  const kept = removeOutliers(candidates, options)
  excluded.outlier = candidates.length - kept.length
  kept.sort((a, b) => (b.volumeUsd ?? b.volume) - (a.volumeUsd ?? a.volume))

  return { excluded, stats: summarize(kept.map((row) => row.price)), tickers: kept }
}

function removeOutliers(rows: TickerRow[], options: FilterOptions): TickerRow[] {
  // With fewer than four prices quartiles say little; keep everything CoinGecko did not flag.
  if (rows.length < 4) return rows
  const sorted = rows.map((row) => row.price).sort((a, b) => a - b)
  const p25 = percentile(sorted, 25)
  const p75 = percentile(sorted, 75)
  const median = percentile(sorted, 50)
  const spread = Math.max((p75 - p25) * options.iqrMultiplier, median * options.minRelativeBand)
  return rows.filter((row) => row.price >= p25 - spread && row.price <= p75 + spread)
}
