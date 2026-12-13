import { describe, expect, it } from 'vitest'
import { computeFairBand, MARGIN_NO_EVIDENCE, MARGIN_STRONG_EVIDENCE, MARGIN_THIN_EVIDENCE } from './fair-band'

describe('computeFairBand', () => {
  it('spans the anchor and every exchange, with the thin-evidence margin for 2 exchanges', () => {
    // Real values from 2026-12-13: CoinGecko ARS 1631, Binance 1762.7, Bitso 1757.
    const band = computeFairBand({ anchor: 1631, evidence: [1762.7, 1757] })!
    expect(band.margin).toBe(MARGIN_THIN_EVIDENCE)
    expect(band.low).toBeCloseTo(1631 * (1 - MARGIN_THIN_EVIDENCE))
    expect(band.high).toBeCloseTo(1762.7 * (1 + MARGIN_THIN_EVIDENCE))
    expect(band.evidenceMedian).toBeCloseTo(1759.85)
    expect(band.premium).toBeCloseTo(1759.85 / 1631 - 1)
    expect(band.evidenceCount).toBe(2)
  })

  it('uses the tight margin with three or more exchanges', () => {
    const band = computeFairBand({ anchor: 1000, evidence: [1000, 1010, 1020] })!
    expect(band.margin).toBe(MARGIN_STRONG_EVIDENCE)
    expect(band.low).toBeCloseTo(1000 * (1 - MARGIN_STRONG_EVIDENCE))
    expect(band.high).toBeCloseTo(1020 * (1 + MARGIN_STRONG_EVIDENCE))
  })

  it('falls back to the anchor alone with the widest margin', () => {
    const band = computeFairBand({ anchor: 5.76, evidence: [] })!
    expect(band.margin).toBe(MARGIN_NO_EVIDENCE)
    expect(band.low).toBeCloseTo(5.76 * (1 - MARGIN_NO_EVIDENCE))
    expect(band.high).toBeCloseTo(5.76 * (1 + MARGIN_NO_EVIDENCE))
    expect(band.premium).toBeNull()
  })

  it('works from evidence alone when the anchor is missing', () => {
    const band = computeFairBand({ anchor: null, evidence: [19.82] })!
    expect(band.anchor).toBeNull()
    expect(band.low).toBeCloseTo(19.82 * (1 - MARGIN_THIN_EVIDENCE))
  })

  it('handles local exchanges trading below the anchor too', () => {
    const band = computeFairBand({ anchor: 100, evidence: [95, 96] })!
    expect(band.low).toBeCloseTo(95 * (1 - MARGIN_THIN_EVIDENCE))
    expect(band.high).toBeCloseTo(100 * (1 + MARGIN_THIN_EVIDENCE))
    expect(band.premium).toBeLessThan(0)
  })

  it('ignores invalid prices and returns null with nothing usable', () => {
    expect(computeFairBand({ anchor: null, evidence: [] })).toBeNull()
    expect(computeFairBand({ anchor: 0, evidence: [Number.NaN, -1] })).toBeNull()
    expect(computeFairBand({ anchor: 10, evidence: [Number.NaN] })!.evidenceCount).toBe(0)
  })
})
