import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { TtlCache } from './cache.js'
import { ApiError, createCoinGeckoClient, type CoinGeckoClient } from './coingecko.js'
import {
  CACHE_TTL_MS,
  CDN_CACHE_CONTROL,
  COINS,
  MAX_TICKER_PAGES_PER_EXCHANGE,
  PRICE_ONLY_VS,
  SUPPORTED_VS_TTL_MS,
  TICKER_EXCHANGES,
  type CoinId,
} from './config.js'
import { registerDemoRoutes, type DemoDeps } from './demo/routes.js'
import { registerSgtRoute, type SgtDeps } from './sgt.js'
import { summarize } from './stats.js'
import { DEFAULT_FILTER, filterTickers, type UpstreamTicker } from './tickers.js'
import {
  EXPECTED_TOKENS,
  loadExpectedToken,
  loadOnchainToken,
  LOOKALIKE_SAMPLE_MINT,
  REPORT_TTL_MS,
  type ExpectedTokenId,
} from './token-report.js'

export const SOURCE = 'CoinGecko API' as const

export interface AppDeps {
  /** Read per request so a key added to the environment is picked up without code changes. */
  getApiKey: () => string | undefined
  fetch?: typeof fetch
  cache?: TtlCache
  now?: () => Date
  /** Judge mode (devnet). Without a chain the demo endpoints answer 503 demo_disabled. */
  demo?: DemoDeps
  /** Read-only mainnet check for Seeker Genesis Tokens. Without it /sgt answers 503 sgt_disabled. */
  sgt?: Omit<SgtDeps, 'cache'>
}

const HEALTH_PAYER_TIMEOUT_MS = 4_000

/** Resolves with `promise`, or with null after `ms`; the timer is always cleared. */
function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

const vsSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z]{3,5}$/, 'vs must be a currency code like ars')
const coinSchema = z.enum(Object.keys(COINS) as [CoinId, ...CoinId[]])

const rateQuery = z.object({ vs: vsSchema })
const historyQuery = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
  vs: vsSchema,
})
const tickersQuery = z.object({ coin: coinSchema.default('tether'), vs: vsSchema })
const tokenReportQuery = z.object({
  expected: z.enum(Object.keys(EXPECTED_TOKENS) as [ExpectedTokenId, ...ExpectedTokenId[]]),
  received: z.string().trim().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, 'received must be a Solana address'),
})

interface SimplePriceEntry {
  [key: string]: number | null | undefined
}

export function createApp(deps: AppDeps) {
  const cache = deps.cache ?? new TtlCache()
  const now = deps.now ?? (() => new Date())
  const client = (): CoinGeckoClient => createCoinGeckoClient({ apiKey: deps.getApiKey(), fetch: deps.fetch })

  async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>) {
    return cache.getOrLoad(key, ttlMs, load)
  }

  function ok<T>(c: Context, result: { value: T; cached: boolean; storedAt: number }) {
    c.header('Cache-Control', CDN_CACHE_CONTROL)
    return c.json({
      cached: result.cached,
      data: result.value,
      fetchedAt: new Date(result.storedAt).toISOString(),
      source: SOURCE,
    })
  }

  async function assertSupportedVs(vs: string) {
    const { value } = await cached('supported_vs', SUPPORTED_VS_TTL_MS, () =>
      client().get<string[]>('/simple/supported_vs_currencies'),
    )
    if (!value.includes(vs)) {
      throw new ApiError(400, 'unsupported_vs', `CoinGecko does not support vs=${vs}`)
    }
  }

  function parse<T extends z.ZodType>(schema: T, c: Context): z.infer<T> {
    const result = schema.safeParse(c.req.query())
    if (!result.success) {
      const message = result.error.issues.map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`).join('; ')
      throw new ApiError(400, 'invalid_query', message)
    }
    return result.data
  }

  const app = new Hono()

  app.get('/', (c) => c.json({ name: 'testigo-proxy', endpoints: ['/health', '/rate', '/history', '/tickers', '/token-report', '/sgt/:address', '/demo/info', '/demo/fund', '/demo/pay', '/demo/cosign'] }))

  app.get('/health', async (c) => {
    c.header('Cache-Control', 'no-store')
    // The payer reading is bounded so /health stays quick when the RPC is slow; null means "not read".
    const payer = deps.demo?.chain
      ? await within(demo.payerStatus(), HEALTH_PAYER_TIMEOUT_MS)
      : null
    return c.json({
      cached: false,
      data: {
        demoConfigured: Boolean(deps.demo?.chain),
        keyConfigured: Boolean(deps.getApiKey()),
        ok: true,
        payer: payer ? { address: payer.payer, low: payer.low, sol: payer.sol, usdc: payer.usdc } : null,
      },
      fetchedAt: now().toISOString(),
      source: SOURCE,
    })
  })

  app.get('/rate', async (c) => {
    const { vs } = parse(rateQuery, c)
    if (!PRICE_ONLY_VS.includes(vs)) await assertSupportedVs(vs)
    const ids = Object.keys(COINS) as CoinId[]
    const result = await cached(`rate:${vs}`, CACHE_TTL_MS, async () => {
      const raw = await client().get<Record<string, SimplePriceEntry>>('/simple/price', {
        ids: ids.join(','),
        include_24hr_change: true,
        include_last_updated_at: true,
        precision: 'full',
        // The dollar price comes along in the same call for the app's $1 peg check.
        vs_currencies: vs === 'usd' ? 'usd' : `${vs},usd`,
      })
      const prices = Object.fromEntries(
        ids.map((id) => {
          const entry = raw[id] ?? {}
          const price = entry[vs]
          const priceUsd = entry.usd
          const updated = entry.last_updated_at
          return [
            id,
            {
              change24h: entry[`${vs}_24h_change`] ?? null,
              lastUpdatedAt: typeof updated === 'number' ? new Date(updated * 1000).toISOString() : null,
              price: typeof price === 'number' ? price : null,
              priceUsd: typeof priceUsd === 'number' ? priceUsd : null,
            },
          ]
        }),
      )
      return { prices, vs }
    })
    return ok(c, result)
  })

  app.get('/history', async (c) => {
    const { vs, days } = parse(historyQuery, c)
    await assertSupportedVs(vs)
    const result = await cached(`history:${vs}:${days}`, CACHE_TTL_MS, async () => {
      const raw = await client().get<{ prices?: [number, number][] }>('/coins/tether/market_chart', {
        days,
        vs_currency: vs,
      })
      const points = (raw.prices ?? []).filter(
        (point): point is [number, number] =>
          Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]),
      )
      if (points.length === 0) throw new ApiError(404, 'not_found', 'CoinGecko returned no price history')
      const stats = summarize(points.map(([, price]) => price))!
      return {
        coin: 'tether' as const,
        days,
        points,
        summary: { first: points[0]![1], last: points[points.length - 1]![1], max: stats.max, min: stats.min },
        vs,
      }
    })
    return ok(c, result)
  })

  app.get('/tickers', async (c) => {
    const { coin, vs } = parse(tickersQuery, c)
    if (!PRICE_ONLY_VS.includes(vs)) await assertSupportedVs(vs)
    const exchanges = TICKER_EXCHANGES[vs] ?? []
    const result = await cached(`tickers:${coin}:${vs}`, CACHE_TTL_MS, async () => {
      const upstream: UpstreamTicker[] = []
      for (const exchange of exchanges) {
        for (let page = 1; page <= MAX_TICKER_PAGES_PER_EXCHANGE; page++) {
          const raw = await client().get<{ tickers?: UpstreamTicker[] }>(`/coins/${coin}/tickers`, {
            exchange_ids: exchange,
            page,
          })
          const tickers = raw.tickers ?? []
          upstream.push(...tickers)
          // 100 per page; a short page is the last one.
          if (tickers.length < 100) break
        }
      }
      const filtered = filterTickers(upstream, {
        ...DEFAULT_FILTER,
        base: COINS[coin].symbol,
        now: now(),
        target: vs,
      })
      return { coin, exchangesQueried: exchanges, vs, ...filtered }
    })
    return ok(c, result)
  })

  app.get('/token-report', async (c) => {
    const { expected, received } = parse(tokenReportQuery, c)
    const result = await cached(`token-report:${expected}:${received}`, REPORT_TTL_MS, async () => {
      const [expectedToken, receivedToken, sample] = await Promise.all([
        cached(`expected:${expected}`, REPORT_TTL_MS, () => loadExpectedToken(client(), expected)),
        cached(`onchain:${received}`, REPORT_TTL_MS, () => loadOnchainToken(client(), received)),
        cached(`onchain:${LOOKALIKE_SAMPLE_MINT}`, REPORT_TTL_MS, () => loadOnchainToken(client(), LOOKALIKE_SAMPLE_MINT)).catch(() => null),
      ])
      return {
        expected: expectedToken.value,
        received: receivedToken.value,
        sample: sample && sample.value.tracked && received !== LOOKALIKE_SAMPLE_MINT ? { label: 'Sample: a real lookalike on Solana mainnet', ...sample.value } : null,
      }
    })
    return ok(c, result)
  })

  const demo = registerDemoRoutes(app, deps.demo ?? {})
  registerSgtRoute(app, { ...deps.sgt, cache })

  app.notFound((c) => {
    c.header('Cache-Control', 'no-store')
    return c.json({ error: { code: 'not_found', message: 'No such endpoint' } }, 404)
  })

  app.onError((error, c) => {
    c.header('Cache-Control', 'no-store')
    if (error instanceof ApiError) {
      return c.json({ error: { code: error.code, message: error.message } }, error.status)
    }
    console.error('unhandled proxy error', error instanceof Error ? error.message : error)
    return c.json({ error: { code: 'internal_error', message: 'Unexpected proxy error' } }, 500)
  })

  return app
}
