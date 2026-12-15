import { describe, expect, it } from 'vitest'
import { downsample, quotesByExchange, summarizeCoin } from './market-summary'
import type { RateData, TickerRow, TickersData } from '@/utils/proxy-client'

function row(exchangeId: string, price: number, volumeUsd: number): TickerRow {
  return {
    base: 'USDT',
    exchange: exchangeId[0]!.toUpperCase() + exchangeId.slice(1),
    exchangeId,
    lastTradedAt: '2026-12-13T11:00:00+00:00',
    price,
    target: 'ARS',
    trustScore: null,
    volume: volumeUsd,
    volumeUsd,
  }
}

const tickers: TickersData = {
  coin: 'tether',
  excluded: {},
  exchangesQueried: ['binance', 'bitso', 'ripio'],
  stats: null,
  tickers: [row('binance', 1762.7, 9_000_000), row('bitso', 1757, 400_000), row('binance', 1770, 10_000)],
  vs: 'ars',
}

const rate: RateData = {
  prices: {
    tether: { change24h: 0.12, lastUpdatedAt: null, price: 1631.11 },
    'usd-coin': { change24h: null, lastUpdatedAt: null, price: 1631.34 },
  },
  vs: 'ars',
}

describe('quotesByExchange', () => {
  it('keeps the first (busiest) row per exchange', () => {
    expect(quotesByExchange(tickers).map((quote) => [quote.exchangeId, quote.price])).toEqual([
      ['binance', 1762.7],
      ['bitso', 1757],
    ])
  })

  it('is empty without data', () => {
    expect(quotesByExchange(undefined)).toEqual([])
  })
})

describe('summarizeCoin', () => {
  it('builds a widened range from the CoinGecko price alone for bolivianos', () => {
    const bob = summarizeCoin(
      'tether',
      { prices: { tether: { change24h: -0.8, lastUpdatedAt: null, price: 12.01, priceUsd: 0.9992 }, 'usd-coin': { change24h: null, lastUpdatedAt: null, price: 12.02 } }, vs: 'bob' },
      { coin: 'tether', excluded: {}, exchangesQueried: [], stats: null, tickers: [], vs: 'bob' },
    )
    expect(bob.priceUsd).toBe(0.9992)
    expect(bob.quotes).toEqual([])
    expect(bob.silentExchanges).toEqual([])
    expect(bob.band).toMatchObject({ evidenceCount: 0, margin: 0.04 })
    expect(bob.band!.low).toBeCloseTo(11.53)
    expect(bob.band!.high).toBeCloseTo(12.49)
  })

  it('builds the band from the anchor and one price per exchange', () => {
    const market = summarizeCoin('tether', rate, tickers)
    expect(market.anchor).toBe(1631.11)
    expect(market.band?.evidenceCount).toBe(2)
    expect(market.band!.low).toBeLessThan(1631.11)
    expect(market.band!.high).toBeGreaterThan(1762.7)
    expect(market.silentExchanges).toEqual(['ripio'])
    expect(market.change24h).toBe(0.12)
  })

  it('still gives a (wider) band from the anchor alone when tickers fail', () => {
    const market = summarizeCoin('usd-coin', rate, undefined)
    expect(market.band?.evidenceCount).toBe(0)
    expect(market.band?.margin).toBe(0.04)
  })

  it('has no band when nothing is known', () => {
    expect(summarizeCoin('tether', undefined, undefined).band).toBeNull()
  })
})

describe('downsample', () => {
  const points = Array.from({ length: 721 }, (_, index) => [index, 1500 + index] as [number, number])

  it('keeps the first and last point and the requested size', () => {
    const out = downsample(points, 120)
    expect(out).toHaveLength(120)
    expect(out[0]).toEqual(points[0])
    expect(out[119]).toEqual(points[720])
  })

  it('returns short series unchanged', () => {
    expect(downsample(points.slice(0, 10), 120)).toHaveLength(10)
  })
})
