import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/create-app.js'
import { TtlCache } from '../src/cache.js'
import { LOOKALIKE_SAMPLE_MINT } from '../src/token-report.js'

const KEY = 'test-key-not-real'
const USDT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
const DEVNET_FAKE = 'FakeMint11111111111111111111111111111111111'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status })
}

const info = (name: string, verified: boolean, coinId: string | null, holders: number, top10: string) => ({
  data: { attributes: { coingecko_coin_id: coinId, gt_score: verified ? 79 : 37, gt_verified: verified, holders: { count: holders, distribution_percentage: { top_10: top10 } }, name, symbol: 'USDT' } },
})

function makeApp(overrides: Record<string, () => Response> = {}) {
  const routes: Record<string, () => Response> = {
    '/coins/tether': () =>
      json({ image: { small: 'https://img/usdt.png' }, market_cap_rank: 3, market_data: { current_price: { usd: 0.9995 }, market_cap: { usd: 1.7e11 }, total_volume: { usd: 2.5e10 } }, name: 'Tether', platforms: { solana: USDT }, symbol: 'usdt' }),
    [`/onchain/networks/solana/tokens/${USDT}/info`]: () => json(info('USDT', true, 'tether', 2_963_956, '60.19')),
    [`/onchain/networks/solana/tokens/${LOOKALIKE_SAMPLE_MINT}/info`]: () => json(info('Tether USD', false, null, 94, '98.2')),
    [`/onchain/networks/solana/tokens/${LOOKALIKE_SAMPLE_MINT}`]: () =>
      json({ data: { attributes: { price_usd: '1.0017' } }, included: [{ attributes: { pool_created_at: '2025-10-11T14:22:00Z' } }, { attributes: { pool_created_at: '2025-10-11T08:07:54Z' } }] }),
    ...overrides,
  }
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input)
    const route = routes[url.pathname.replace('/api/v3', '')]
    return route ? route() : json({ status: { error_message: 'Not found' } }, 404)
  })
  return { app: createApp({ cache: new TtlCache(), fetch: fetchMock as unknown as typeof fetch, getApiKey: () => KEY }), fetchMock }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function read(response: Response): Promise<any> {
  return response.json()
}

describe('GET /token-report', () => {
  it('marks a mint CoinGecko has never seen as not tracked, next to the verified expected token and a labeled sample', async () => {
    const { app } = makeApp()
    const response = await app.request(`/token-report?expected=tether&received=${DEVNET_FAKE}`)
    expect(response.status).toBe(200)
    const { data, source } = await read(response)
    expect(source).toBe('CoinGecko API')
    expect(data.received).toEqual({ mint: DEVNET_FAKE, tracked: false })
    expect(data.expected).toMatchObject({ holders: 2_963_956, mainnetMint: USDT, marketCapRank: 3, name: 'Tether', priceUsd: 0.9995, symbol: 'USDT', verified: true })
    expect(data.sample).toMatchObject({
      coingeckoCoinId: null,
      firstPoolCreatedAt: '2025-10-11T08:07:54Z',
      holders: 94,
      label: 'Sample: a real lookalike on Solana mainnet',
      name: 'Tether USD',
      top10Percent: 98.2,
      verified: false,
    })
  })

  it('reports a tracked lookalike as received without repeating it as the sample', async () => {
    const { data } = await read(await makeApp().app.request(`/token-report?expected=tether&received=${LOOKALIKE_SAMPLE_MINT}`))
    expect(data.received).toMatchObject({ coingeckoCoinId: null, name: 'Tether USD', tracked: true, verified: false })
    expect(data.sample).toBeNull()
  })

  it('still answers when the sample lookup fails', async () => {
    const { app } = makeApp({ [`/onchain/networks/solana/tokens/${LOOKALIKE_SAMPLE_MINT}/info`]: () => json({}, 500) })
    const { data } = await read(await app.request(`/token-report?expected=tether&received=${DEVNET_FAKE}`))
    expect(data.sample).toBeNull()
    expect(data.received.tracked).toBe(false)
  })

  it('validates the query', async () => {
    const { app } = makeApp()
    expect((await app.request(`/token-report?expected=dogecoin&received=${DEVNET_FAKE}`)).status).toBe(400)
    expect((await app.request('/token-report?expected=tether&received=../../x')).status).toBe(400)
  })

  it('caches the report so a second request makes no upstream calls', async () => {
    const { app, fetchMock } = makeApp()
    await app.request(`/token-report?expected=tether&received=${DEVNET_FAKE}`)
    const calls = fetchMock.mock.calls.length
    await app.request(`/token-report?expected=tether&received=${DEVNET_FAKE}`)
    expect(fetchMock.mock.calls.length).toBe(calls)
  })
})
