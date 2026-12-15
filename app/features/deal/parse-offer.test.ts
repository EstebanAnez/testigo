import { describe, expect, it } from 'vitest'
import { parseLocaleNumber, parseOffer, type ParsedOffer } from './parse-offer'

type Expected = Partial<Omit<ParsedOffer, 'notes'>> & { notes?: string[] }

// Real-world offer shapes from Argentine and Bolivian WhatsApp and P2P groups.
const cases: [string, Expected][] = [
  ['vendo 200 usdt a 1540', { amount: 200, asset: 'USDT', fiat: 'ARS', rate: 1540, side: 'sell', total: 308_000 }],
  ['compro 500 u$d a 1.535', { amount: 500, asset: 'USD', rate: 1535, side: 'buy' }],
  ['1540 x usdt', { amount: null, asset: 'USDT', rate: 1540, side: null }],
  ['200 dólares a 6,96 bs', { amount: 200, asset: 'USD', fiat: 'BOB', rate: 6.96, total: 1392 }],
  ['Vendo 1.000 USDT @ 1.545,50', { amount: 1000, rate: 1545.5, side: 'sell' }],
  ['compro usdc 300 a 1550 pesos', { amount: 300, asset: 'USDC', fiat: 'ARS', rate: 1550, side: 'buy' }],
  ['te dejo 100 usdt en 154 lucas', { amount: 100, rate: 1540, side: 'sell', total: 154_000 }],
  ['VENDO 50 USDT A 1545', { amount: 50, rate: 1545, side: 'sell' }],
  ['vendo 1k usdt a 1540', { amount: 1000, rate: 1540 }],
  ['vendo 2.500 usdc a 1.548', { amount: 2500, asset: 'USDC', rate: 1548 }],
  ['Compro 300 USDT, pago 1530 c/u', { amount: 300, rate: 1530, side: 'buy' }],
  ['vendo 150 usdt x 1545', { amount: 150, rate: 1545 }],
  ['Hola! Vendo 200 USDT 💵 a $1.540 cada uno', { amount: 200, rate: 1540, side: 'sell' }],
  ['busco 100 dolares a 1520', { amount: 100, asset: 'USD', rate: 1520, side: 'buy' }],
  ['necesito 400 usdt, pago hasta 1550', { amount: 400, rate: 1550, side: 'buy' }],
  ['vendo usdt a 1550', { amount: null, rate: 1550, side: 'sell' }],
  ['Vendo 1000 usdt total 1.540.000 pesos', { amount: 1000, rate: 1540, total: 1_540_000 }],
  ['compro 250 usdt a 1,535', { amount: 250, rate: 1535 }],
  ['vendo 100 usdt a 1540,50', { amount: 100, rate: 1540.5 }],
  ['cambio 500 usdt a 1540', { amount: 500, rate: 1540, side: null }],
  ['vendo 300 usdt\na 1545\nzona centro', { amount: 300, rate: 1545 }],
  ['vendo 200 USDT a 6,95 bs', { fiat: 'BOB', rate: 6.95 }],
  ['compro 1.000 dolares a 6,97 bolivianos', { amount: 1000, fiat: 'BOB', rate: 6.97, side: 'buy' }],
  ['vendo 500 usdt a 7 bs', { amount: 500, fiat: 'BOB', rate: 7 }],
  ['vendo 100 tether a 1540', { asset: 'USDT', rate: 1540 }],
  ['Vendo 50 USDC a 1.552', { amount: 50, asset: 'USDC', rate: 1552 }],
  ['vendo 300 verdes a 1530', { amount: 300, asset: 'USD' }],
  ['compro 200 usdt a 5,80 reales', { fiat: 'BRL', rate: 5.8 }],
  ['vendo 100 usdt a 19,90 mxn', { fiat: 'MXN', rate: 19.9 }],
  ['1,54 lucas el usdt, tengo 200', { amount: 200, fiat: 'ARS', rate: 1540, side: 'sell' }],
  ['vendo 200 usdt por 308 lucas', { amount: 200, rate: 1540, total: 308_000 }],
  ['precio 1545, minimo 100 usdt', { amount: 100, rate: 1545 }],
  ['hola, tenes usdt?', { amount: null, fiat: null, notes: ['nothing-found'], rate: null }],
  ['vendo 200 usdt', { amount: 200, rate: null, total: null }],
  ['Vendo 0,5 usdt a 1540', { amount: 0.5, rate: 1540, total: 770 }],
  ['compro u$s 1000 a $1530', { amount: 1000, asset: 'USD', rate: 1530, side: 'buy' }],
  ['vendo 200usdt a1540', { amount: 200, rate: 1540 }],
  ['VENTA USDT 1.550 | mínimo 50', { asset: 'USDT', rate: 1550, side: 'sell' }],
]

describe('parseOffer on real-world messages', () => {
  it.each(cases)('%s', (text, expected) => {
    const { notes, ...fields } = expected
    const result = parseOffer(text)
    expect(result).toMatchObject(fields)
    for (const note of notes ?? []) expect(result.notes).toContain(note)
  })

  it('has at least 30 real-world cases', () => {
    expect(cases.length).toBeGreaterThanOrEqual(30)
  })
})

describe('parseOffer notes and options', () => {
  it('marks the currency as assumed when the message names none', () => {
    expect(parseOffer('vendo 200 usdt a 1540').notes).toContain('fiat-assumed')
    expect(parseOffer('vendo 200 usdt a 1540 pesos').notes).not.toContain('fiat-assumed')
  })

  it('uses the default currency from the app when none is written', () => {
    expect(parseOffer('vendo 100 usdt a 5,77', { defaultFiat: 'BRL' })).toMatchObject({ fiat: 'BRL', rate: 5.77 })
  })

  it('derives the rate from a total and says so', () => {
    const result = parseOffer('te dejo 100 usdt en 154 lucas')
    expect(result.notes).toContain('rate-from-total')
  })

  it('reads a boliviano offer, with the currency named or picked in the app', () => {
    expect(parseOffer('Vendo 100 usdt a 12,5', { defaultFiat: 'BOB' })).toMatchObject({ amount: 100, fiat: 'BOB', rate: 12.5, side: 'sell', total: 1250 })
    expect(parseOffer('Vendo 100 usdt a 12,5 bs')).toMatchObject({ amount: 100, fiat: 'BOB', notes: [], rate: 12.5 })
  })

  it('reads Uruguayan pesos, and takes "pesos" alone as the picked peso', () => {
    expect(parseOffer('vendo 200 usdt a 41 pesos uruguayos')).toMatchObject({ amount: 200, fiat: 'UYU', rate: 41 })
    expect(parseOffer('vendo 200 usdt a 41,5 pesos', { defaultFiat: 'UYU' })).toMatchObject({ fiat: 'UYU', rate: 41.5 })
    expect(parseOffer('vendo 200 usdt a 1540 pesos', { defaultFiat: 'BOB' })).toMatchObject({ fiat: 'ARS', rate: 1540 })
  })

  it('flags a rate that makes no sense for the currency instead of hiding it', () => {
    const result = parseOffer('vendo 100 usdt a 15 pesos')
    expect(result.rate).toBe(15)
    expect(result.notes).toContain('rate-implausible')
  })

  it('notes generic "dollars" so the UI can ask whether it means USDT, USDC or cash', () => {
    expect(parseOffer('vendo 100 dolares a 1540').notes).toContain('generic-dollars')
  })
})

describe('parseLocaleNumber', () => {
  it.each([
    ['1540', 1540],
    ['1.540', 1540],
    ['1,535', 1535],
    ['1.540,50', 1540.5],
    ['1,540.50', 1540.5],
    ['1540,50', 1540.5],
    ['6,96', 6.96],
    ['6.96', 6.96],
    ['0,500', 0.5],
    ['1.000.000', 1_000_000],
    ['1,5', 1.5],
  ])('%s -> %d', (raw, value) => {
    expect(parseLocaleNumber(raw)).toBe(value)
  })
})
