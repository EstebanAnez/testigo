import { describe, expect, it } from 'vitest'
import { formatDateTime, formatDecimalString, formatPercent, formatRate, formatSignedPercent, formatTotal, formatUsd, secondsSince } from './format'
import { localeFromTag, STRINGS, translate } from '@/features/i18n/strings'
import { chartSegments } from '@/components/line-chart'

describe('number formatting', () => {
  it('uses Argentine separators in Spanish and US separators in English', () => {
    expect(formatRate(1631.11, 'ARS', 'es')).toBe('1.631,11 ARS')
    expect(formatRate(1631.11, 'ARS', 'en')).toBe('1,631.11 ARS')
  })

  it('uses per-currency decimals', () => {
    expect(formatRate(5.7654, 'BRL', 'en')).toBe('5.765 BRL')
    expect(formatTotal(780000, 'ARS', 'es')).toBe('780.000 ARS')
    expect(formatTotal(2882.5, 'BRL', 'en')).toBe('2,882.50 BRL')
  })

  it('formats dollar amounts without needless decimals', () => {
    expect(formatUsd(500, 'USDT', 'es')).toBe('500 USDT')
    expect(formatUsd(12.5, 'USDC', 'en')).toBe('12.50 USDC')
  })

  it('signs percentages with a real minus sign', () => {
    expect(formatSignedPercent(0.0812, 'en')).toBe('+8.1%')
    expect(formatSignedPercent(-0.129, 'es')).toBe('−12,9%')
    expect(formatSignedPercent(0.00001, 'en')).toBe('0.0%')
    expect(formatPercent(-0.015, 'en')).toBe('1.5%')
  })

  it('never reports negative ages', () => {
    expect(secondsSince(10_000, 4_000)).toBe(0)
    expect(secondsSince(10_000, 25_500)).toBe(15)
  })
})

describe('i18n', () => {
  it('has the same keys in both languages, none empty', () => {
    expect(Object.keys(STRINGS.es).sort()).toEqual(Object.keys(STRINGS.en).sort())
    for (const locale of ['es', 'en'] as const) {
      for (const [key, value] of Object.entries(STRINGS[locale])) {
        expect(value.trim(), `${locale}:${key}`).not.toBe('')
      }
    }
  })

  it('uses the same placeholders in both languages', () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()
    for (const key of Object.keys(STRINGS.en) as (keyof typeof STRINGS.en)[]) {
      expect(placeholders(STRINGS.es[key]), key).toEqual(placeholders(STRINGS.en[key]))
    }
  })

  it('fills placeholders and leaves unknown ones visible', () => {
    expect(translate('en', 'today.updated', { seconds: 12 })).toBe('Updated 12 s ago')
    expect(translate('es', 'today.updated', {})).toBe('Actualizado hace {seconds} s')
  })

  it('keeps the CoinGecko attribution wording in every language', () => {
    expect(STRINGS.es['attribution.data']).toBe('Data by CoinGecko API')
  })

  it('maps device language tags', () => {
    expect(localeFromTag('es-AR')).toBe('es')
    expect(localeFromTag('es_419')).toBe('es')
    expect(localeFromTag('es')).toBe('es')
    expect(localeFromTag('en-US')).toBe('en')
    expect(localeFromTag('pt-BR')).toBe('en')
    expect(localeFromTag(undefined)).toBe('en')
  })
})

describe('chartSegments', () => {
  it('joins consecutive points and spans the full width', () => {
    const segments = chartSegments([1, 2, 1], 200, 100, 1, 2)
    expect(segments).toHaveLength(2)
    // First segment rises (negative angle in screen space), second falls.
    expect(segments[0]!.angle).toBeLessThan(0)
    expect(segments[1]!.angle).toBeGreaterThan(0)
    const totalHorizontal = segments.reduce((sum, segment) => sum + segment.width * Math.cos(segment.angle), 0)
    expect(totalHorizontal).toBeCloseTo(200)
  })

  it('draws nothing for a single point or zero size', () => {
    expect(chartSegments([1], 200, 100, 0, 2)).toEqual([])
    expect(chartSegments([1, 2], 0, 100, 0, 2)).toEqual([])
  })
})

describe('formatDecimalString', () => {
  it('uses the locale separators without float rounding', () => {
    expect(formatDecimalString('0.8', 'es')).toBe('0,8')
    expect(formatDecimalString('0.8', 'en')).toBe('0.8')
    expect(formatDecimalString('1540.5', 'es')).toBe('1.540,5')
    expect(formatDecimalString('1540.5', 'en')).toBe('1,540.5')
    expect(formatDecimalString('1000000', 'en')).toBe('1,000,000')
    expect(formatDecimalString('0.000001', 'es')).toBe('0,000001')
  })
})

describe('formatDateTime', () => {
  it('shows day, month, year and time in each language', () => {
    const at = Date.parse('2026-12-15T05:21:38Z')
    expect(formatDateTime(at, 'en', 'America/Mexico_City')).toMatch(/Dec 14, 2026.*11:21/)
    expect(formatDateTime(at, 'es', 'America/Mexico_City')).toMatch(/14.*dic.*2026.*11:21|14.*dic.*2026.*23:21/)
  })
})
