import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTER, filterTickers, type UpstreamTicker } from '../src/tickers.js'
import realPage from './fixtures/tether-tickers-binance-page2.json' with { type: 'json' }

const fixture = realPage.tickers as unknown as UpstreamTicker[]
const arsRow = fixture.find((ticker) => ticker.target === 'ARS')!
const fixtureNow = new Date(Date.parse(arsRow.last_traded_at!) + 60_000)

function options(overrides: Partial<Parameters<typeof filterTickers>[1]> = {}) {
  return { ...DEFAULT_FILTER, base: 'USDT', now: fixtureNow, target: 'ars', ...overrides }
}

function ticker(overrides: Partial<UpstreamTicker> & { exchange?: string }): UpstreamTicker {
  const { exchange = 'example', ...rest } = overrides
  return {
    base: 'USDT',
    converted_volume: { usd: 1000 },
    is_anomaly: false,
    is_stale: false,
    last: 1540,
    last_traded_at: fixtureNow.toISOString(),
    market: { identifier: exchange, name: exchange.toUpperCase() },
    target: 'ARS',
    trust_score: 'green',
    volume: 100,
    ...rest,
  }
}

describe('filterTickers on a real CoinGecko response', () => {
  it('keeps only the USDT/ARS ticker and counts the rest as wrong pairs', () => {
    const result = filterTickers(fixture, options())
    expect(result.tickers).toHaveLength(1)
    expect(result.tickers[0]).toMatchObject({ base: 'USDT', exchangeId: 'binance', target: 'ARS', price: arsRow.last })
    expect(result.excluded.wrongPair).toBe(fixture.length - 1)
    expect(result.stats).toMatchObject({ count: 1, median: arsRow.last, min: arsRow.last, max: arsRow.last })
  })

  it('drops the real ticker once its last trade is older than the max age', () => {
    const later = new Date(fixtureNow.getTime() + DEFAULT_FILTER.maxTradeAgeMs + 1)
    const result = filterTickers(fixture, options({ now: later }))
    expect(result.tickers).toHaveLength(0)
    expect(result.excluded.oldTrade).toBe(1)
    expect(result.stats).toBeNull()
  })
})

describe('filterTickers rules', () => {
  it('matches base and target case-insensitively', () => {
    const result = filterTickers([ticker({ base: 'usdt', target: 'ars' })], options())
    expect(result.tickers).toHaveLength(1)
  })

  it('excludes tickers CoinGecko flags as stale or anomalous', () => {
    const result = filterTickers(
      [ticker({ exchange: 'a', is_stale: true }), ticker({ exchange: 'b', is_anomaly: true }), ticker({ exchange: 'c' })],
      options(),
    )
    expect(result.tickers.map((row) => row.exchangeId)).toEqual(['c'])
    expect(result.excluded).toMatchObject({ upstreamAnomaly: 1, upstreamStale: 1 })
  })

  it('excludes missing or non-positive prices and missing trade times', () => {
    const result = filterTickers(
      [ticker({ exchange: 'a', last: null }), ticker({ exchange: 'b', last: 0 }), ticker({ exchange: 'c', last_traded_at: null })],
      options(),
    )
    expect(result.tickers).toHaveLength(0)
    expect(result.excluded).toMatchObject({ noPrice: 2, oldTrade: 1 })
  })

  it('removes duplicate markets returned by overlapping pages', () => {
    const result = filterTickers([ticker({ exchange: 'a' }), ticker({ exchange: 'a', last: 1541 })], options())
    expect(result.tickers).toHaveLength(1)
    expect(result.excluded.duplicate).toBe(1)
  })

  it('drops price outliers outside the Tukey fence and computes stats on the rest', () => {
    const prices = [1530, 1540, 1545, 1560, 1550, 3100]
    const rows = prices.map((last, index) => ticker({ exchange: `ex${index}`, last }))
    const result = filterTickers(rows, options())
    expect(result.excluded.outlier).toBe(1)
    expect(result.tickers.map((row) => row.price)).not.toContain(3100)
    expect(result.stats).toEqual({ count: 5, max: 1560, median: 1545, min: 1530, p25: 1540, p75: 1550 })
  })

  it('keeps a tight market intact thanks to the relative band', () => {
    const rows = [1540, 1540, 1540, 1540, 1555].map((last, index) => ticker({ exchange: `ex${index}`, last }))
    expect(filterTickers(rows, options()).tickers).toHaveLength(5)
  })

  it('does not apply the outlier fence with fewer than four tickers', () => {
    const rows = [1540, 1545, 3000].map((last, index) => ticker({ exchange: `ex${index}`, last }))
    expect(filterTickers(rows, options()).tickers).toHaveLength(3)
  })

  it('orders kept tickers by USD volume, largest first', () => {
    const rows = [
      ticker({ converted_volume: { usd: 10 }, exchange: 'small' }),
      ticker({ converted_volume: { usd: 999 }, exchange: 'big' }),
    ]
    expect(filterTickers(rows, options()).tickers.map((row) => row.exchangeId)).toEqual(['big', 'small'])
  })
})
