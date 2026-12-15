import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/create-app.js'
import { TtlCache } from '../src/cache.js'
import realPage from './fixtures/tether-tickers-binance-page2.json' with { type: 'json' }

const FAKE_KEY = 'test-key-not-real'
const NOW = new Date('2026-12-13T05:00:00Z')

type Route = (url: URL) => Response

function upstream(routes: Record<string, Route>) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    const headers = new Headers(init?.headers)
    if (headers.get('x-cg-pro-api-key') !== FAKE_KEY) return new Response('{}', { status: 401 })
    const route = routes[url.pathname.replace('/api/v3', '')]
    return route ? route(url) : new Response('{}', { status: 404 })
  })
}

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', ...init.headers }, ...init })
}

// Test-only: response bodies are asserted structurally, so treat them as loosely typed JSON.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function read(response: Response): Promise<any> {
  return response.json()
}

const supported: Route = () => json(['usd', 'ars', 'eur'])

function makeApp(routes: Record<string, Route>, apiKey: string | null = FAKE_KEY, now: Date = NOW) {
  const fetchMock = upstream({ '/simple/supported_vs_currencies': supported, ...routes })
  const app = createApp({ cache: new TtlCache(), fetch: fetchMock as unknown as typeof fetch, getApiKey: () => apiKey ?? undefined, now: () => now })
  return { app, fetchMock }
}

describe('GET /health', () => {
  it('reports whether a key is configured without revealing it', async () => {
    const withKey = await makeApp({}).app.request('/health')
    const body = await read(withKey)
    expect(body).toMatchObject({ data: { keyConfigured: true, ok: true }, source: 'CoinGecko API' })
    expect(JSON.stringify(body)).not.toContain(FAKE_KEY)
    const withoutKey = await makeApp({}, null).app.request('/health')
    expect((await read(withoutKey)).data.keyConfigured).toBe(false)
  })
})

describe('GET /rate', () => {
  it('returns USDT and USDC in the envelope with CDN cache headers', async () => {
    const { app, fetchMock } = makeApp({
      '/simple/price': (url) => {
        expect(url.searchParams.get('ids')).toBe('tether,usd-coin')
        expect(url.searchParams.get('vs_currencies')).toBe('ars,usd')
        return json(
          {
            tether: { ars: 1500.5, ars_24h_change: 0.4, last_updated_at: 1_765_000_000, usd: 0.9992 },
            'usd-coin': { ars: 1499.9, ars_24h_change: null, last_updated_at: 1_765_000_000 },
          },
          { headers: { 'set-cookie': 'upstream=1', 'x-upstream-secret': 'nope' } },
        )
      },
    })
    const response = await app.request('/rate?vs=ARS')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=60, stale-while-revalidate=120')
    expect(response.headers.get('set-cookie')).toBeNull()
    expect(response.headers.get('x-upstream-secret')).toBeNull()
    const body = await read(response)
    expect(body).toMatchObject({
      cached: false,
      data: { prices: { tether: { change24h: 0.4, price: 1500.5, priceUsd: 0.9992 }, 'usd-coin': { change24h: null, price: 1499.9, priceUsd: null } }, vs: 'ars' },
      source: 'CoinGecko API',
    })
    expect(typeof body.fetchedAt).toBe('string')

    const again = await (await read(await app.request('/rate?vs=ars')))
    expect(again.cached).toBe(true)
    // supported_vs + simple/price once each; the second request is served from cache.
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('rejects a malformed vs with a clean 400', async () => {
    const response = await makeApp({}).app.request('/rate?vs=1')
    expect(response.status).toBe(400)
    expect((await read(response)).error.code).toBe('invalid_query')
  })

  it('rejects a vs CoinGecko does not support', async () => {
    const response = await makeApp({}).app.request('/rate?vs=zzz')
    expect(response.status).toBe(400)
    expect((await read(response)).error.code).toBe('unsupported_vs')
  })

  it('asks for usd only once', async () => {
    const { app } = makeApp({
      '/simple/price': (url) => {
        expect(url.searchParams.get('vs_currencies')).toBe('usd')
        return json({ tether: { usd: 0.97 }, 'usd-coin': { usd: 1 } })
      },
    })
    expect((await read(await app.request('/rate?vs=usd'))).data.prices.tether).toMatchObject({ price: 0.97, priceUsd: 0.97 })
  })

  it.each(['bob', 'uyu'])('prices %s, which CoinGecko serves on /simple/price but does not list as a vs currency', async (vs) => {
    const { app, fetchMock } = makeApp({ '/simple/price': () => json({ tether: { [vs]: 12.01, usd: 1 }, 'usd-coin': { [vs]: 12.02, usd: 1 } }) })
    const response = await app.request(`/rate?vs=${vs}`)
    expect(response.status).toBe(200)
    expect((await read(response)).data.prices.tether.price).toBe(12.01)

    // No local exchange: an empty list, and no ticker request that could match the crypto token called BOB.
    const tickers = await app.request(`/tickers?coin=tether&vs=${vs}`)
    expect(tickers.status).toBe(200)
    expect((await read(tickers)).data).toMatchObject({ exchangesQueried: [], stats: null, tickers: [] })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    expect((await app.request(`/history?vs=${vs}`)).status).toBe(400)
  })

  it('maps upstream rate limiting to 503 without caching the error', async () => {
    const response = await makeApp({ '/simple/price': () => json({}, { status: 429 }) }).app.request('/rate?vs=ars')
    expect(response.status).toBe(503)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await read(response)).toEqual({
      error: { code: 'upstream_rate_limited', message: 'CoinGecko is rate limiting the proxy; try again shortly' },
    })
  })

  it('answers 503 key_not_configured when the key is missing', async () => {
    const response = await makeApp({}, null).app.request('/rate?vs=ars')
    expect(response.status).toBe(503)
    expect((await read(response)).error.code).toBe('key_not_configured')
  })
})

describe('GET /history', () => {
  it('validates days and summarizes the series', async () => {
    const { app } = makeApp({
      '/coins/tether/market_chart': (url) => {
        expect(url.searchParams.get('days')).toBe('30')
        return json({ prices: [[1, 1500], [2, 1480], [3, 1520]] })
      },
    })
    const body = await (await read(await app.request('/history?vs=ars&days=30')))
    expect(body.data).toMatchObject({ coin: 'tether', days: 30, summary: { first: 1500, last: 1520, max: 1520, min: 1480 } })
    expect((await app.request('/history?vs=ars&days=0')).status).toBe(400)
    expect((await app.request('/history?vs=ars&days=abc')).status).toBe(400)
  })
})

describe('GET /tickers', () => {
  it('pages per exchange, filters to the vs currency and returns stats', async () => {
    const arsRow = realPage.tickers.find((ticker) => ticker.target === 'ARS')!
    const fresh = new Date(Date.parse(arsRow.last_traded_at) + 60_000)
    const pages: string[] = []
    const { app } = makeApp(
      {
        '/coins/tether/tickers': (url) => {
          const exchange = url.searchParams.get('exchange_ids')
          const page = url.searchParams.get('page')
          pages.push(`${exchange}:${page}`)
          // Binance: a full page without ARS, then the real page 2 (100 tickers, one USDT/ARS), then a short page.
          if (exchange === 'binance' && page === '1') {
            return json({ name: 'Tether', tickers: realPage.tickers.filter((ticker) => ticker.target !== 'ARS').concat(realPage.tickers[0]!) })
          }
          if (exchange === 'binance' && page === '2') return json(realPage)
          return json({ name: 'Tether', tickers: [] })
        },
      },
      FAKE_KEY,
      fresh,
    )
    const response = await app.request('/tickers?coin=tether&vs=ars')
    expect(response.status).toBe(200)
    const body = await read(response)
    expect(pages.slice(0, 3)).toEqual(['binance:1', 'binance:2', 'binance:3'])
    // Every other exchange stops after its first, short page.
    expect(pages.slice(3).every((entry) => entry.endsWith(':1'))).toBe(true)
    expect(body.data.tickers).toHaveLength(1)
    expect(body.data.tickers[0]).toMatchObject({ exchangeId: 'binance', price: arsRow.last, target: 'ARS' })
    expect(body.data.stats).toMatchObject({ count: 1, median: arsRow.last })
    expect(body.source).toBe('CoinGecko API')
  })

  it('rejects an unknown coin', async () => {
    const response = await makeApp({}).app.request('/tickers?coin=bitcoin&vs=ars')
    expect(response.status).toBe(400)
  })
})

describe('unknown routes', () => {
  it('answer JSON 404', async () => {
    const response = await makeApp({}).app.request('/nope')
    expect(response.status).toBe(404)
    expect((await read(response)).error.code).toBe('not_found')
  })
})
