/**
 * Parses informal dollar offers as people write them on WhatsApp in Argentina, Bolivia and Uruguay:
 *   "vendo 200 usdt a 1540", "compro 500 u$d a 1.535", "1540 x usdt", "200 dólares a 6,96 bs",
 *   "te dejo 100 usdt en 154 lucas".
 *
 * Pure and dependency free. Every field may be null: the UI shows what was understood and lets the
 * user correct it. Side is the AUTHOR's side ("vendo" = the author sells).
 */

export type OfferSide = 'sell' | 'buy'
export type OfferAsset = 'USDT' | 'USDC' | 'USD'
export type OfferFiat = 'ARS' | 'BOB' | 'BRL' | 'MXN' | 'CLP' | 'EUR' | 'UYU'

export type ParseNote =
  | 'fiat-assumed'
  | 'rate-from-total'
  | 'amount-from-total'
  | 'rate-implausible'
  | 'generic-dollars'
  | 'nothing-found'

export interface ParsedOffer {
  side: OfferSide | null
  asset: OfferAsset | null
  amount: number | null
  rate: number | null
  fiat: OfferFiat | null
  total: number | null
  notes: ParseNote[]
}

export interface ParseOptions {
  /** Currency assumed when the message names none (usually the currency picked in the app). */
  defaultFiat?: OfferFiat
}

/** Rough per-dollar ranges used only to tell a rate from a total. Generous on purpose. */
export const PLAUSIBLE_RATE: Record<OfferFiat, [number, number]> = {
  ARS: [300, 20_000],
  BOB: [5, 30],
  BRL: [3, 12],
  CLP: [500, 2_000],
  EUR: [0.5, 2],
  MXN: [10, 40],
  UYU: [20, 80],
}

const SELL_WORDS = new Set(['vendo', 'vendemos', 'venta', 'vende', 'vender', 'ofrezco', 'ofrecemos', 'tengo', 'dejo', 'sell', 'selling'])
const BUY_WORDS = new Set(['compro', 'compramos', 'compra', 'comprar', 'busco', 'buscamos', 'necesito', 'buy', 'buying'])
const ASSET_WORDS: Record<string, OfferAsset> = {
  dl: 'USD',
  dls: 'USD',
  dolar: 'USD',
  dolares: 'USD',
  dolarcitos: 'USD',
  tether: 'USDT',
  usd: 'USD',
  usdc: 'USDC',
  usdt: 'USDT',
  usdts: 'USDT',
  verdes: 'USD',
}
const FIAT_WORDS: Record<string, OfferFiat> = {
  ars: 'ARS',
  bob: 'BOB',
  boliviano: 'BOB',
  bolivianos: 'BOB',
  brl: 'BRL',
  bs: 'BOB',
  clp: 'CLP',
  eur: 'EUR',
  euros: 'EUR',
  mxn: 'MXN',
  peso: 'ARS',
  pesos: 'ARS',
  real: 'BRL',
  reales: 'BRL',
  uruguayo: 'UYU',
  uruguayos: 'UYU',
  uyu: 'UYU',
}
/** "Pesos" alone means the picked currency when that one is a peso, otherwise Argentine pesos. */
const PESO_WORDS = new Set(['peso', 'pesos'])
const PESO_FIATS: readonly OfferFiat[] = ['ARS', 'CLP', 'MXN', 'UYU']
const MULTIPLIERS: Record<string, number> = { k: 1000, luca: 1000, lucas: 1000, mil: 1000 }
const STRONG_RATE_CUES = new Set(['a', '@', 'x', 'por', 'al', 'precio', 'tasa', 'cotizacion', 'cotizo'])
const WEAK_RATE_CUES = new Set(['en', 'pago', 'hasta', 'cambio'])
const PER_UNIT_WORDS = new Set(['cu', 'cada'])
const TOTAL_CUES = new Set(['total', 'son', 'serian', 'todo'])

type Token =
  | { kind: 'num'; value: number; lucas: boolean }
  | { kind: 'word'; text: string }
  | { kind: 'sym'; text: '$' | '@' }

export function parseOffer(text: string, options: ParseOptions = {}): ParsedOffer {
  const tokens = tokenize(text)
  const notes: ParseNote[] = []

  let side: OfferSide | null = null
  let asset: OfferAsset | null = null
  let explicitFiat: OfferFiat | null = null
  let sawDollarSign = false
  let sawPesos = false
  for (const token of tokens) {
    if (token.kind === 'word') {
      if (side === null && SELL_WORDS.has(token.text)) side = 'sell'
      else if (side === null && BUY_WORDS.has(token.text)) side = 'buy'
      const mappedAsset = ASSET_WORDS[token.text]
      if (mappedAsset && (asset === null || asset === 'USD')) asset = mappedAsset
      const mappedFiat = FIAT_WORDS[token.text]
      if (PESO_WORDS.has(token.text)) sawPesos = true
      else if (mappedFiat && explicitFiat === null) explicitFiat = mappedFiat
    } else if (token.kind === 'sym' && token.text === '$') {
      sawDollarSign = true
    } else if (token.kind === 'num' && token.lucas && explicitFiat === null) {
      explicitFiat = 'ARS'
    }
  }

  // "41 pesos uruguayos": the specific word wins; "pesos" alone decides only when nothing else does.
  if (explicitFiat === null && sawPesos) {
    explicitFiat = options.defaultFiat && PESO_FIATS.includes(options.defaultFiat) ? options.defaultFiat : 'ARS'
  }
  const fiat: OfferFiat = explicitFiat ?? options.defaultFiat ?? 'ARS'
  if (explicitFiat === null && !sawDollarSign) notes.push('fiat-assumed')
  const [minRate, maxRate] = PLAUSIBLE_RATE[fiat]
  const plausibleRate = (value: number) => value >= minRate && value <= maxRate

  // Classify every number by its neighbours.
  type Role = 'amount' | 'rate' | 'total' | 'fiatValue'
  const numbers: { index: number; value: number; lucas: boolean; strong?: Role; weak?: Role }[] = []
  tokens.forEach((token, index) => {
    if (token.kind !== 'num') return
    const entry: (typeof numbers)[number] = { index, lucas: token.lucas, value: token.value }
    const next = meaningful(tokens, index, 1)
    const afterNext = meaningful(tokens, next?.index ?? index, 1)
    const previous = meaningful(tokens, index, -1)
    const previousWord = previous && previous.token.kind !== 'num' ? textOf(previous.token) : null
    const nextWord = next && next.token.kind !== 'num' ? textOf(next.token) : null
    const afterNextWord = afterNext && afterNext.token.kind !== 'num' ? textOf(afterNext.token) : null

    if (nextWord && PER_UNIT_WORDS.has(nextWord)) entry.strong = 'rate'
    else if (nextWord && (nextWord === 'x' || nextWord === 'por' || nextWord === 'el') && afterNextWord && ASSET_WORDS[afterNextWord]) entry.strong = 'rate'
    else if (nextWord && ASSET_WORDS[nextWord]) entry.strong = 'amount'
    else if (previousWord && TOTAL_CUES.has(previousWord)) entry.strong = 'total'
    else if (previousWord && STRONG_RATE_CUES.has(previousWord)) entry.strong = 'rate'
    else if (previousWord && WEAK_RATE_CUES.has(previousWord)) entry.weak = 'rate'
    else if (previousWord && ASSET_WORDS[previousWord]) entry.weak = 'amount'
    else if (nextWord && FIAT_WORDS[nextWord]) entry.weak = 'fiatValue'
    numbers.push(entry)
  })

  let amount: number | null = null
  let rate: number | null = null
  let total: number | null = null
  const used = new Set<number>()
  const take = (role: Role, strength: 'strong' | 'weak') =>
    numbers.find((entry) => !used.has(entry.index) && entry[strength] === role)

  // A number after the asset word ("usdt 1.550") is the amount only if it cannot be the rate, or
  // another number already looks like the rate ("u$s 1000 a 1530").
  const hasRateCandidate = numbers.some((entry) => entry.strong === 'rate' || entry.weak === 'rate' || entry.lucas)
  const weakAmount = take('amount', 'weak')
  const amountEntry =
    take('amount', 'strong') ?? (weakAmount && (hasRateCandidate || !plausibleRate(weakAmount.value)) ? weakAmount : undefined)
  if (amountEntry) {
    amount = amountEntry.value
    used.add(amountEntry.index)
  }

  // Lucas, explicit totals and per-unit rates. A "lucas" number is a rate when it is plausible
  // as one ("1,54 lucas"), otherwise a total ("154 lucas" for 100 USDT).
  for (const entry of numbers) {
    if (used.has(entry.index)) continue
    if (entry.lucas) {
      if (rate === null && plausibleRate(entry.value)) rate = entry.value
      else if (total === null) total = entry.value
      used.add(entry.index)
    }
  }
  const totalEntry = take('total', 'strong')
  if (totalEntry && total === null) {
    total = totalEntry.value
    used.add(totalEntry.index)
  }
  if (rate === null) {
    const rateEntry = take('rate', 'strong') ?? take('rate', 'weak') ?? take('fiatValue', 'weak')
    if (rateEntry) {
      if (amount !== null && !plausibleRate(rateEntry.value) && plausibleRate(rateEntry.value / amount)) {
        total = rateEntry.value
      } else {
        rate = rateEntry.value
      }
      used.add(rateEntry.index)
    }
  }
  // Leftover numbers: fill whichever of rate and amount is still missing.
  for (const entry of numbers) {
    if (used.has(entry.index)) continue
    if (rate === null && plausibleRate(entry.value)) rate = entry.value
    else if (amount === null) amount = entry.value
    else if (total === null && rate === null) total = entry.value
    else continue
    used.add(entry.index)
  }

  if (rate === null && total !== null && amount) {
    rate = round(total / amount, 4)
    notes.push('rate-from-total')
  } else if (amount === null && total !== null && rate) {
    amount = round(total / rate, 2)
    notes.push('amount-from-total')
  }
  if (total === null && rate !== null && amount !== null) total = round(rate * amount, 2)
  if (rate !== null && !plausibleRate(rate)) notes.push('rate-implausible')
  if (asset === 'USD') notes.push('generic-dollars')
  if (amount === null && rate === null) notes.push('nothing-found')

  return { amount, asset, fiat: amount === null && rate === null && explicitFiat === null ? null : fiat, notes, rate, side, total }
}

/** Spanish and English number formats: 1.540 / 1540 / 1.540,50 / 1540,50 / 6,96 / 1,535 / 1,540.50. */
export function parseLocaleNumber(raw: string): number {
  const hasDot = raw.includes('.')
  const hasComma = raw.includes(',')
  if (hasDot && hasComma) {
    const decimal = raw.lastIndexOf('.') > raw.lastIndexOf(',') ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    return Number(raw.split(thousands).join('').replace(decimal, '.'))
  }
  const separator = hasDot ? '.' : hasComma ? ',' : null
  if (!separator) return Number(raw)
  const parts = raw.split(separator)
  if (parts.length > 2) return Number(parts.join(''))
  const [whole, fraction] = parts as [string, string]
  // One separator followed by exactly three digits is a thousands separator ("1.540", "1,535"),
  // unless the whole part is 0 ("0,500").
  if (fraction.length === 3 && whole !== '0') return Number(whole + fraction)
  return Number(`${whole}.${fraction}`)
}

function tokenize(text: string): Token[] {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/c\/u/g, ' cu ')
    .replace(/u\$[sd]|us\$/g, ' usd ')
  const tokens: Token[] = []
  for (const match of normalized.matchAll(/(\d+(?:[.,]\d+)*)|([a-z]+)|([$@])/g)) {
    if (match[1]) {
      tokens.push({ kind: 'num', lucas: false, value: parseLocaleNumber(match[1]) })
    } else if (match[2]) {
      const word = match[2]
      const previous = tokens[tokens.length - 1]
      const multiplier = MULTIPLIERS[word]
      if (multiplier && previous?.kind === 'num') {
        previous.value *= multiplier
        if (word === 'luca' || word === 'lucas') previous.lucas = true
        continue
      }
      tokens.push({ kind: 'word', text: word })
    } else if (match[3]) {
      tokens.push({ kind: 'sym', text: match[3] as '$' | '@' })
    }
  }
  return tokens
}

function textOf(token: Token): string {
  return token.kind === 'num' ? '' : token.text
}

/** Next or previous token, skipping the "$" sign and filler words. */
function meaningful(tokens: Token[], from: number, step: 1 | -1): { token: Token; index: number } | null {
  for (let index = from + step; index >= 0 && index < tokens.length; index += step) {
    const token = tokens[index]!
    if (token.kind === 'sym' && token.text === '$') continue
    if (token.kind === 'word' && (token.text === 'uno' || token.text === 'de')) continue
    return { index, token }
  }
  return null
}

function round(value: number, decimals: number) {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}
