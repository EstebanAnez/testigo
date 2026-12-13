import { describe, expect, it } from 'vitest'
import { computeFairBand } from '@/features/market/fair-band'
import { judgeOffer, readerActionFor, TOO_GOOD_TOLERANCE } from './judge-offer'

// Band from the 2026-12-13 measurements: anchor 1631, Binance 1762.7, Bitso 1757 (2.5% margin).
// low = 1631 * 0.975 = 1590.225, high = 1762.7 * 1.025 = 1806.7675
const band = computeFairBand({ anchor: 1631, evidence: [1762.7, 1757] })!

describe('readerActionFor', () => {
  it('flips the author side', () => {
    expect(readerActionFor('sell')).toBe('buy')
    expect(readerActionFor('buy')).toBe('sell')
    expect(readerActionFor(null)).toBeNull()
  })
})

describe('judgeOffer when the reader buys (author says "vendo")', () => {
  it('is fair at the local exchange price', () => {
    const result = judgeOffer({ amount: 200, band, rate: 1760, side: 'sell' })
    expect(result).toMatchObject({ gapToBand: 0, readerAction: 'buy', totalFiat: 352_000, totalUsd: 200, verdict: 'fair' })
    expect(result.vsExchanges).toBeCloseTo(1760 / 1759.85 - 1)
    expect(result.vsAnchor).toBeCloseTo(1760 / 1631 - 1)
  })

  it('is expensive above the top of the band, with the gap per unit and in total', () => {
    const result = judgeOffer({ amount: 100, band, rate: 1850, side: 'sell' })
    expect(result.verdict).toBe('expensive')
    expect(result.gapToBandPerUnit).toBeCloseTo(1850 - band.high)
    expect(result.gapToBandTotal).toBeCloseTo((1850 - band.high) * 100, 1)
    expect(result.gapToBand).toBeGreaterThan(0)
  })

  it('stays fair slightly under the band (within the tolerance)', () => {
    const rate = band.low * (1 - TOO_GOOD_TOLERANCE / 2)
    expect(judgeOffer({ amount: 100, band, rate, side: 'sell' }).verdict).toBe('fair')
  })

  it('is too good to be true far under the band', () => {
    const result = judgeOffer({ amount: 500, band, rate: 1400, side: 'sell' })
    expect(result.verdict).toBe('too-good')
    expect(result.gapToBand).toBeLessThan(-TOO_GOOD_TOLERANCE)
  })
})

describe('judgeOffer when the reader sells (author says "compro")', () => {
  it('is expensive (a bad rate for the reader) below the band', () => {
    expect(judgeOffer({ amount: 100, band, rate: 1500, side: 'buy' }).verdict).toBe('expensive')
  })

  it('is fair inside the band', () => {
    expect(judgeOffer({ amount: 100, band, rate: 1700, side: 'buy' }).verdict).toBe('fair')
  })

  it('is too good to be true far above the band', () => {
    expect(judgeOffer({ amount: 100, band, rate: 1950, side: 'buy' }).verdict).toBe('too-good')
  })
})

describe('judgeOffer without enough information', () => {
  it('reports no-rate when there is no band (for example BOB)', () => {
    const result = judgeOffer({ amount: 200, band: null, rate: 6.96, side: 'sell' })
    expect(result).toMatchObject({ totalFiat: 1392, verdict: 'no-rate' })
  })

  it('is incomplete without a rate or a side', () => {
    expect(judgeOffer({ amount: 200, band, rate: null, side: 'sell' }).verdict).toBe('incomplete')
    expect(judgeOffer({ amount: 200, band, rate: 1700, side: null }).verdict).toBe('incomplete')
  })

  it('still judges without an amount, leaving totals empty', () => {
    const result = judgeOffer({ amount: null, band, rate: 1850, side: 'sell' })
    expect(result).toMatchObject({ gapToBandTotal: null, totalFiat: null, verdict: 'expensive' })
  })
})
