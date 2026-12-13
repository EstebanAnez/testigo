/**
 * Receipt core: a canonical JSON of the deal, its SHA-256, and the exact text both parties sign.
 * The counterparty endpoint on the proxy signs the same text (proxy/src/demo/config.ts receiptMessage).
 */

export interface DealRecord {
  /** What the Testigo user did: "buy" means they received the tokens. */
  side: 'buy' | 'sell'
  /** Decimal amount received, in token units. */
  amount: string
  token: string
  mint: string
  /** Agreed price per token in `currency`, or null when the deal was not checked first. */
  rate: number | null
  currency: string | null
  /** Fiat total (amount × rate) when a rate is known, and the token amount. */
  totals: { fiat: number | null; tokens: string }
  txSignature: string
  /** ISO 8601, when the payment was confirmed. */
  timestamp: string
  recipientWallet: string
  senderWallet: string | null
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

/** JSON with object keys sorted at every level and no whitespace, so the same deal always hashes the same. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalize(value))
}

function normalize(value: unknown): Json {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('canonical JSON cannot hold NaN or Infinity')
    return value
  }
  if (typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'bigint') return value.toString()
  if (Array.isArray(value)) return value.map(normalize)
  if (typeof value === 'object') {
    const out: { [key: string]: Json } = {}
    for (const key of Object.keys(value as object).sort()) out[key] = normalize((value as Record<string, unknown>)[key])
    return out
  }
  throw new Error(`unsupported value in canonical JSON: ${typeof value}`)
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function receiptMessage(hashHex: string): string {
  return `Testigo receipt v1\nsha256:${hashHex}`
}

/** Memo anchored on devnet: short, greppable, and only the hash (no amounts or addresses). */
export function receiptMemo(hashHex: string): string {
  return `testigo-receipt-v1:${hashHex}`
}

export function receiptShareText(input: {
  deal: DealRecord
  hash: string
  userSignature: string
  counterparty: { label: string; signer: string; signature: string } | null
  memoSignature: string | null
  explorerUrl: (signature: string) => string
}): string {
  const { deal } = input
  const lines = [
    'Testigo receipt (Solana devnet test)',
    `${deal.amount} ${deal.token} · mint ${deal.mint}`,
    deal.rate !== null && deal.currency ? `Rate: ${deal.rate} ${deal.currency}` : null,
    `Payment: ${input.explorerUrl(deal.txSignature)}`,
    `Recipient: ${deal.recipientWallet}`,
    deal.senderWallet ? `Sender: ${deal.senderWallet}` : null,
    `SHA-256: ${input.hash}`,
    `Recipient signature: ${input.userSignature}`,
    input.counterparty ? `${input.counterparty.label} (${input.counterparty.signer}): ${input.counterparty.signature}` : null,
    input.memoSignature ? `Anchored: ${input.explorerUrl(input.memoSignature)}` : null,
    `Deal JSON: ${canonicalJson(deal)}`,
  ]
  return lines.filter((line): line is string => line !== null).join('\n')
}
