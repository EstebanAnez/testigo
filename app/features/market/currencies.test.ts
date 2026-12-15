import { describe, expect, it } from 'vitest'
import { evaluateDeal, mergeFields } from '@/features/deal/deal-view-model'
import { parseOffer } from '@/features/deal/parse-offer'
import { isGlobalPriceOnly, isMarketFiat } from './currencies'
import { computeFairBand } from './fair-band'

describe('bolivianos and Uruguayan pesos', () => {
  it('are in the picker, marked as having no local exchange data', () => {
    for (const fiat of ['BOB', 'UYU'] as const) {
      expect(isMarketFiat(fiat)).toBe(true)
      expect(isGlobalPriceOnly(fiat)).toBe(true)
    }
    expect(isGlobalPriceOnly('ARS')).toBe(false)
  })

  it.each([
    ['Vendo 100 usdt a 12,1', 'fair'],
    ['Vendo 100 usdt a 12,9', 'expensive'],
    ['Vendo 100 usdt a 10,5', 'too-good'],
  ])('%s is judged as %s against the range from the CoinGecko price', (text, verdict) => {
    const band = computeFairBand({ anchor: 12.01, evidence: [] })
    const fields = mergeFields(parseOffer(text, { defaultFiat: 'BOB' }), {}, 'BOB')
    expect(fields.fiat).toBe('BOB')
    expect(evaluateDeal(fields, band).judgement.verdict).toBe(verdict)
  })
})
