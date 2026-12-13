/**
 * Witness core: the small part of the Solana Pay spec Testigo needs, plus the verdict logic.
 *
 * Deliberately dependency free (plain strings and bigints) so the app and the devnet scripts in
 * /scripts share it without sharing a node_modules. See docs/DECISIONS.md, "Solana Pay subset".
 *
 * Spec: https://docs.solanapay.com/spec (transfer request URLs).
 */

export interface TransferRequestFields {
  recipient: string
  /** Decimal amount in token units, for example "1.5". */
  amount?: string
  splToken?: string
  references?: string[]
  label?: string
  message?: string
  memo?: string
}

/** Builds a Solana Pay transfer request URL: solana:<recipient>?amount=..&spl-token=..&reference=.. */
export function encodeTransferRequestUrl(fields: TransferRequestFields): string {
  if (!isBase58Address(fields.recipient)) throw new Error('recipient is not a valid address')
  const params: string[] = []
  if (fields.amount !== undefined) {
    if (!/^\d+(\.\d+)?$/.test(fields.amount)) throw new Error('amount must be a plain decimal number')
    params.push(`amount=${fields.amount}`)
  }
  if (fields.splToken) {
    if (!isBase58Address(fields.splToken)) throw new Error('spl-token is not a valid address')
    params.push(`spl-token=${fields.splToken}`)
  }
  for (const reference of fields.references ?? []) {
    if (!isBase58Address(reference)) throw new Error('reference is not a valid address')
    params.push(`reference=${reference}`)
  }
  if (fields.label) params.push(`label=${encodeURIComponent(fields.label)}`)
  if (fields.message) params.push(`message=${encodeURIComponent(fields.message)}`)
  if (fields.memo) params.push(`memo=${encodeURIComponent(fields.memo)}`)
  return `solana:${fields.recipient}${params.length ? `?${params.join('&')}` : ''}`
}

/** Parses a transfer request URL back into fields. Throws on anything that is not a transfer request. */
export function parseTransferRequestUrl(url: string): TransferRequestFields {
  const match = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?(.*))?$/.exec(url.trim())
  if (!match) throw new Error('not a Solana Pay transfer request')
  const fields: TransferRequestFields = { recipient: match[1]! }
  for (const pair of (match[2] ?? '').split('&').filter(Boolean)) {
    const [rawKey, rawValue = ''] = pair.split('=')
    const value = decodeURIComponent(rawValue)
    switch (rawKey) {
      case 'amount':
        fields.amount = value
        break
      case 'spl-token':
        fields.splToken = value
        break
      case 'reference':
        fields.references = [...(fields.references ?? []), value]
        break
      case 'label':
        fields.label = value
        break
      case 'message':
        fields.message = value
        break
      case 'memo':
        fields.memo = value
        break
    }
  }
  return fields
}

export function isBase58Address(value: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)
}

/** "1.5" with 6 decimals -> 1500000n. Rejects more decimals than the token has. */
export function toBaseUnits(amount: string, decimals: number): bigint {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim())
  if (!match) throw new Error(`not a decimal amount: ${amount}`)
  const fraction = match[2] ?? ''
  if (fraction.length > decimals) throw new Error(`more than ${decimals} decimals: ${amount}`)
  return BigInt(match[1]!) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0') || '0')
}

/** 1500000n with 6 decimals -> "1.5". */
export function formatBaseUnits(value: bigint, decimals: number): string {
  const negative = value < 0n
  const absolute = negative ? -value : value
  const scale = 10n ** BigInt(decimals)
  const whole = absolute / scale
  const fraction = (absolute % scale).toString().padStart(decimals, '0').replace(/0+$/, '')
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`
}

/** The subset of a jsonParsed getTransaction result the verdict needs. */
export interface TokenBalanceLike {
  accountIndex: number
  mint: string
  owner?: string
  uiTokenAmount: { amount: string; decimals: number }
}

export interface ParsedTransactionLike {
  slot?: number | bigint
  blockTime?: number | bigint | null
  meta: {
    err: unknown
    preTokenBalances?: readonly TokenBalanceLike[] | null
    postTokenBalances?: readonly TokenBalanceLike[] | null
  } | null
  transaction: { message: { accountKeys: readonly (string | { pubkey: string })[] } }
}

export interface ExpectedTransfer {
  recipient: string
  mint: string
  /** Amount in base units. */
  amount: bigint
  reference: string
}

export interface MintReceipt {
  mint: string
  amount: bigint
  decimals: number
}

export type WitnessVerdict =
  | { kind: 'real'; received: bigint; extra: bigint }
  | { kind: 'short'; received: bigint; missing: bigint }
  | { kind: 'fake-token'; received: MintReceipt[] }
  | { kind: 'failed'; error: unknown }
  | { kind: 'nothing-received' }
  | { kind: 'reference-missing' }

/**
 * Decides what the recipient actually received in a transaction, by comparing the recipient's
 * token balances before and after (owner-based, so it works for any token account the recipient
 * owns, including Token-2022 accounts).
 *
 * Order matters: a failed transaction moves nothing; the right mint in full is "real"; the right
 * mint but less is "short"; only other mints is "fake-token" (same name or symbol is irrelevant,
 * only the mint address counts).
 */
export function classifyTransfer(
  tx: ParsedTransactionLike,
  expected: ExpectedTransfer,
  options: { requireReference?: boolean } = {},
): WitnessVerdict {
  const keys = tx.transaction.message.accountKeys.map((key) => (typeof key === 'string' ? key : key.pubkey))
  // A pasted signature has no reference to match; a watched request must carry its own.
  if (options.requireReference !== false && !keys.includes(expected.reference)) return { kind: 'reference-missing' }
  if (!tx.meta) return { error: 'missing transaction metadata', kind: 'failed' }
  if (tx.meta.err) return { error: tx.meta.err, kind: 'failed' }

  const received = receivedByOwner(tx.meta.preTokenBalances ?? [], tx.meta.postTokenBalances ?? [], expected.recipient)
  const expectedMint = received.find((entry) => entry.mint === expected.mint)
  if (expectedMint && expectedMint.amount > 0n) {
    if (expectedMint.amount >= expected.amount) {
      return { extra: expectedMint.amount - expected.amount, kind: 'real', received: expectedMint.amount }
    }
    return { kind: 'short', missing: expected.amount - expectedMint.amount, received: expectedMint.amount }
  }
  const others = received.filter((entry) => entry.mint !== expected.mint && entry.amount > 0n)
  if (others.length > 0) return { kind: 'fake-token', received: others }
  return { kind: 'nothing-received' }
}

/** Net positive token balance changes per mint for accounts owned by `owner`. */
export function receivedByOwner(
  pre: readonly TokenBalanceLike[],
  post: readonly TokenBalanceLike[],
  owner: string,
): MintReceipt[] {
  const before = new Map(pre.map((balance) => [balance.accountIndex, balance]))
  const totals = new Map<string, MintReceipt>()
  for (const balance of post) {
    if (balance.owner !== owner) continue
    const previous = before.get(balance.accountIndex)
    const delta = BigInt(balance.uiTokenAmount.amount) - BigInt(previous?.uiTokenAmount.amount ?? '0')
    const entry = totals.get(balance.mint) ?? { amount: 0n, decimals: balance.uiTokenAmount.decimals, mint: balance.mint }
    entry.amount += delta
    totals.set(balance.mint, entry)
  }
  return [...totals.values()].filter((entry) => entry.amount !== 0n)
}

/** The owner whose balance of `mint` dropped the most in this transaction: who paid. */
export function senderOf(tx: ParsedTransactionLike, mint: string): string | null {
  const pre = tx.meta?.preTokenBalances ?? []
  const post = new Map((tx.meta?.postTokenBalances ?? []).map((balance) => [balance.accountIndex, balance]))
  let best: { owner: string; drop: bigint } | null = null
  for (const before of pre) {
    if (before.mint !== mint || !before.owner) continue
    const after = BigInt(post.get(before.accountIndex)?.uiTokenAmount.amount ?? '0')
    const drop = BigInt(before.uiTokenAmount.amount) - after
    if (drop > 0n && (!best || drop > best.drop)) best = { drop, owner: before.owner }
  }
  return best?.owner ?? null
}

/** Polling backoff for getSignaturesForAddress: 1.5 s, growing by half each time, capped at 8 s. */
export function pollDelayMs(attempt: number): number {
  return Math.min(Math.round(1500 * 1.5 ** Math.max(0, attempt)), 8000)
}

/** A payment request stays open this long; after that the screen shows "expired". */
export const REQUEST_TTL_MS = 15 * 60 * 1000

export function isExpired(createdAt: number, now: number, ttlMs = REQUEST_TTL_MS): boolean {
  return now - createdAt >= ttlMs
}
