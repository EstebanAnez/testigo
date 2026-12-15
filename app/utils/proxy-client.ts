import { AppConfig } from '@/constants/app-config'

/** Every proxy response has this envelope (see proxy/src/envelope.ts). */
export interface ProxyEnvelope<T> {
  data: T
  source: 'CoinGecko API' | 'Solana mainnet'
  fetchedAt: string
  cached: boolean
}

export interface ProxyErrorBody {
  error: { code: string; message: string }
}

export interface RateData {
  vs: string
  prices: Record<'tether' | 'usd-coin', { price: number; priceUsd?: number | null; change24h: number | null; lastUpdatedAt: string | null }>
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

const GET_TIMEOUT_MS = 8_000

export async function proxyGet<T>(path: string, params: Record<string, string | number>, signal?: AbortSignal) {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  const url = `${AppConfig.proxyUrl}${path}?${query}`
  // A stalled request (for example a cold serverless start that hangs) fails after 8 s so the query retries,
  // instead of waiting for the platform's much longer socket timeout.
  const timeout = AbortSignal.timeout(GET_TIMEOUT_MS)
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const error = (body as ProxyErrorBody | null)?.error
    throw new ProxyError(response.status, error?.code ?? 'http_error', error?.message ?? `HTTP ${response.status}`)
  }
  return body as ProxyEnvelope<T>
}

async function proxyPost<T>(path: string, body: unknown) {
  const response = await fetch(`${AppConfig.proxyUrl}${path}`, {
    body: JSON.stringify(body),
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    method: 'POST',
  })
  const parsed: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const error = (parsed as ProxyErrorBody | null)?.error
    throw new ProxyError(response.status, error?.code ?? 'http_error', error?.message ?? `HTTP ${response.status}`)
  }
  return (parsed as { data: T }).data
}

export interface ExpectedTokenReport {
  coinId: string
  name: string
  symbol: string
  imageUrl: string | null
  mainnetMint: string
  priceUsd: number | null
  marketCapUsd: number | null
  volume24hUsd: number | null
  marketCapRank: number | null
  holders: number | null
  verified: boolean
}

export interface OnchainTokenReport {
  mint: string
  tracked: true
  name: string
  symbol: string
  coingeckoCoinId: string | null
  verified: boolean
  gtScore: number | null
  holders: number | null
  top10Percent: number | null
  priceUsd: number | null
  firstPoolCreatedAt: string | null
}

export interface TokenReportData {
  expected: ExpectedTokenReport
  received: OnchainTokenReport | { mint: string; tracked: false }
  sample: (OnchainTokenReport & { label: string }) | null
}

/** Whether a public address holds a Seeker Genesis Token on mainnet. Information only. */
export interface SgtData {
  address: string
  cluster: 'mainnet'
  holdsSgt: boolean
}

export interface DemoInfo {
  enabled: boolean
  cluster: 'devnet'
  payer: string | null
  usdcMint: string
  impostorMint: string | null
  limits: { fundSol: number; maxTokens: number }
  /** The demo payer's devnet balances; null fields mean the proxy could not read them just now. */
  balance?: { low: boolean | null; sol: number | null; usdc: number | null }
}

export type DemoPayKind = 'real' | 'fake' | 'short'

export const demoApi = {
  info: async () => (await proxyGet<DemoInfo>('/demo/info', {})).data,
  fund: (wallet: string) =>
    proxyPost<{ signature: string; lamports: number; wallet: string }>('/demo/fund', { wallet }),
  pay: (body: { amount: string; kind: DemoPayKind; recipient: string; reference: string }) =>
    proxyPost<{ signature: string; amount: string; decimals: number; kind: DemoPayKind; mint: string }>(
      '/demo/pay',
      body,
    ),
  cosign: (hash: string) =>
    proxyPost<{ label: string; message: string; signature: string; signer: string }>('/demo/cosign', { hash }),
}

export const proxyApi = {
  rate: (vs: string) => proxyGet<RateData>('/rate', { vs }),
  history: (vs: string, days: number) => proxyGet<HistoryData>('/history', { vs, days }),
  tickers: (coin: string, vs: string) => proxyGet<TickersData>('/tickers', { coin, vs }),
  tokenReport: (expected: 'tether' | 'usd-coin', received: string) =>
    proxyGet<TokenReportData>('/token-report', { expected, received }),
  sgt: (wallet: string) => proxyGet<SgtData>(`/sgt/${encodeURIComponent(wallet)}`, {}),
}
