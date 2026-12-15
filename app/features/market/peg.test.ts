import { describe, expect, it } from 'vitest'
import { translate } from '@/features/i18n/strings'
import { formatDollarPrice } from '@/utils/format'
import { pegStatus } from './peg'

describe('pegStatus', () => {
  it.each([1, 0.9992, 1.0004, 0.99, 1.01])('%d is on the peg', (price) => {
    expect(pegStatus(price)).toBe('on')
  })

  it.each([0.97, 0.9899, 1.0101, 1.2])('%d is off the peg', (price) => {
    expect(pegStatus(price)).toBe('off')
  })

  it.each([null, undefined, 0, -1, Number.NaN])('%s says nothing', (price) => {
    expect(pegStatus(price)).toBeNull()
  })
})

describe('peg warning text', () => {
  it('names the coin and its worldwide price in both languages', () => {
    expect(translate('en', 'peg.off', { asset: 'USDT', price: formatDollarPrice(0.97, 'en') })).toBe(
      'USDT is trading at $0.97 worldwide right now.',
    )
    expect(translate('es', 'peg.off', { asset: 'USDT', price: formatDollarPrice(0.97, 'es') })).toBe(
      'USDT cotiza a US$ 0,97 en el mundo ahora.',
    )
  })
})
