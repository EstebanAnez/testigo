import { RATE_DECIMALS, TOTAL_DECIMALS } from '@/features/market/currencies'
import type { OfferFiat } from '@/features/deal/parse-offer'

export type AppLocale = 'es' | 'en'

const NUMBER_LOCALE: Record<AppLocale, string> = { en: 'en-US', es: 'es-AR' }

function formatNumber(value: number, locale: AppLocale, decimals: number) {
  return new Intl.NumberFormat(NUMBER_LOCALE[locale], {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(value)
}

/** A per-dollar rate, e.g. "1.631,11 ARS" (es) or "1,631.11 ARS" (en). */
export function formatRate(value: number, fiat: OfferFiat, locale: AppLocale) {
  return `${formatNumber(value, locale, RATE_DECIMALS[fiat])} ${fiat}`
}

/** The rate number alone, for big display. */
export function formatRateNumber(value: number, fiat: OfferFiat, locale: AppLocale) {
  return formatNumber(value, locale, RATE_DECIMALS[fiat])
}

export function formatTotal(value: number, fiat: OfferFiat, locale: AppLocale) {
  return `${formatNumber(value, locale, TOTAL_DECIMALS[fiat])} ${fiat}`
}

/** Stablecoin or dollar amounts: two decimals unless whole. */
export function formatUsd(value: number, asset: string, locale: AppLocale) {
  const decimals = Number.isInteger(value) ? 0 : 2
  return `${formatNumber(value, locale, decimals)} ${asset}`
}

/** A coin's price in US dollars: "$0.97" (en) or "US$ 0,97" (es). */
export function formatDollarPrice(value: number, locale: AppLocale) {
  return `${locale === 'es' ? 'US$ ' : '$'}${formatNumber(value, locale, 2)}`
}

/** A fraction as a signed percentage: 0.0812 -> "+8.1%". */
export function formatSignedPercent(fraction: number, locale: AppLocale, decimals = 1) {
  const rounded = Number((fraction * 100).toFixed(decimals))
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
  return `${sign}${formatNumber(Math.abs(rounded), locale, decimals)}%`
}

export function formatPercent(fraction: number, locale: AppLocale, decimals = 1) {
  return `${formatNumber(Math.abs(fraction) * 100, locale, decimals)}%`
}

/** Seconds since a timestamp, never negative. */
export function secondsSince(timestampMs: number, nowMs: number) {
  return Math.max(0, Math.floor((nowMs - timestampMs) / 1000))
}

/** Short day label for chart axes, e.g. "14 nov" / "Nov 14". */
export function formatDay(timestampMs: number, locale: AppLocale) {
  return new Intl.DateTimeFormat(NUMBER_LOCALE[locale], { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(timestampMs),
  )
}

/** Day and time on the phone's clock, e.g. "14 dic 2026, 23:21" / "Dec 14, 2026, 11:21 PM". */
export function formatDateTime(timestampMs: number, locale: AppLocale, timeZone?: string) {
  return new Intl.DateTimeFormat(NUMBER_LOCALE[locale], {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    timeZone,
    year: 'numeric',
  }).format(new Date(timestampMs))
}

/**
 * A decimal string from base units ("1000.5", "0.8") in the locale's separators, without going
 * through floating point: "1.000,5" (es) or "1,000.5" (en).
 */
export function formatDecimalString(value: string, locale: AppLocale) {
  const negative = value.startsWith('-')
  const [whole = '0', fraction = ''] = (negative ? value.slice(1) : value).split('.')
  const group = locale === 'es' ? '.' : ','
  const decimal = locale === 'es' ? ',' : '.'
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, group)
  return `${negative ? '−' : ''}${grouped}${fraction ? decimal + fraction : ''}`
}

/** A rate as people write it: "1.420" rather than "1.420,00" when it is a whole number. */
export function formatRateCompact(value: number, fiat: OfferFiat, locale: AppLocale) {
  return new Intl.NumberFormat(NUMBER_LOCALE[locale], { maximumFractionDigits: RATE_DECIMALS[fiat] }).format(value)
}
