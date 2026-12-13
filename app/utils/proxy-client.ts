import { AppConfig } from '@/constants/app-config'

/** Every proxy response has this envelope (see proxy/src/envelope.ts). */
export interface ProxyEnvelope<T> {
  data: T
  source: 'CoinGecko API'
  fetchedAt: string
  cached: boolean
}

export interface ProxyErrorBody {
  error: { code: string; message: string }
}

export interface RateData {
  vs: string
  prices: Record<'tether' | 'usd-coin', { price: number; change24h: number | null; lastUpdatedAt: string | null }>
}

export interface HistoryData {
  coin: 'tether'
  vs: string
  days: number
  points: [number, number][]
  summary: { first: number; last: number; min: number; max: number }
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

export interface TickerStats {
  count: number
  median: number
  p25: number
  p75: number
  min: number
  max: number
}

export interface TickersData {
  coin: string
  vs: string
  exchangesQueried: string[]
  tickers: TickerRow[]
  stats: TickerStats | null
  excluded: Record<string, number>
}

export class ProxyError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export async function proxyGet<T>(path: string, params: Record<string, string | number>, signal?: AbortSignal) {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  const url = `${AppConfig.proxyUrl}${path}?${query}`
  const response = await fetch(url, { signal, headers: { accept: 'application/json' } })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const error = (body as ProxyErrorBody | null)?.error
    throw new ProxyError(response.status, error?.code ?? 'http_error', error?.message ?? `HTTP ${response.status}`)
  }
  return body as ProxyEnvelope<T>
}

export const proxyApi = {
  rate: (vs: string) => proxyGet<RateData>('/rate', { vs }),
  history: (vs: string, days: number) => proxyGet<HistoryData>('/history', { vs, days }),
  tickers: (coin: string, vs: string) => proxyGet<TickersData>('/tickers', { coin, vs }),
}
