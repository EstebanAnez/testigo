import { describe, expect, it } from 'vitest'
import { dealStatus, editableNumber, evaluateDeal, mergeFields } from './deal-view-model'
import { parseLocaleNumber, parseOffer } from './parse-offer'
import { computeFairBand } from '@/features/market/fair-band'

const band = computeFairBand({ anchor: 1631, evidence: [1757, 1762] })!

describe('mergeFields', () => {
  it('uses what the parser read when nothing was edited', () => {
    const fields = mergeFields(parseOffer('Vendo 500 usdt a 1.560'), {}, 'ARS')
    expect(fields).toEqual({ amount: 500, asset: 'USDT', fiat: 'ARS', rate: 1560, side: 'sell' })
  })

  it('lets the user fix any field, including clearing the side', () => {
    const fields = mergeFields(
      parseOffer('Vendo 500 usdt a 1.560'),
      { amountText: '1.000', asset: 'USDC', fiat: 'BRL', rateText: '5,76', side: null },
      'ARS',
    )
    expect(fields).toEqual({ amount: 1000, asset: 'USDC', fiat: 'BRL', rate: 5.76, side: null })
  })

  it('treats an emptied or invalid field as missing', () => {
    const fields = mergeFields(parseOffer('Vendo 500 usdt a 1.560'), { amountText: '', rateText: 'abc' }, 'ARS')
    expect(fields.amount).toBeNull()
    expect(fields.rate).toBeNull()
  })

  it('falls back to USDT and the picked currency', () => {
    const fields = mergeFields(parseOffer(''), {}, 'MXN')
    expect(fields.asset).toBe('USDT')
    expect(fields.fiat).toBe('MXN')
  })
})

describe('dealStatus', () => {
  const base = { amount: 100, asset: 'USDT' as const, fiat: 'ARS' as const, rate: 1700, side: 'sell' as const }
  it('asks for the rate first, then for prices, then for the side', () => {
    expect(dealStatus({ ...base, rate: null }, band)).toBe('needs-rate')
    expect(dealStatus(base, null)).toBe('needs-market')
    expect(dealStatus({ ...base, side: null }, band)).toBe('needs-side')
    expect(dealStatus(base, band)).toBe('judged')
  })
})

describe('evaluateDeal', () => {
  it('flags a seller far below the band as too good to be true', () => {
    const fields = mergeFields(parseOffer('Vendo 1000 usdt a 1.420, solo hoy'), {}, 'ARS')
    const { status, judgement } = evaluateDeal(fields, band)
    expect(status).toBe('judged')
    expect(judgement.verdict).toBe('too-good')
    expect(judgement.totalFiat).toBe(1_420_000)
  })

  it('calls a buyer paying the exchange price fair', () => {
    const fields = mergeFields(parseOffer('Compro 200 USDC, pago 1745 c/u'), {}, 'ARS')
    expect(evaluateDeal(fields, band).judgement.verdict).toBe('fair')
  })
})

describe('editableNumber', () => {
  it('round-trips through the locale parser in both languages', () => {
    for (const value of [1560, 1631.11, 5.765, 0.8612, 17.25, 950.5]) {
      for (const locale of ['es', 'en'] as const) {
        expect(parseLocaleNumber(editableNumber(value, locale))).toBeCloseTo(value, 4)
      }
    }
  })

  it('is empty for a missing value', () => {
    expect(editableNumber(null, 'es')).toBe('')
  })
})
