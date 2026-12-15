import type { RealToken, WitnessAsset } from '@/features/witness/cluster-config'
import type { WatchResult } from '@/features/witness/witness-chain'
import { formatBaseUnits } from '@/features/witness/witness-core'

/** One past Witness result, as kept on the phone. Plain strings only, so it survives JSON. */
export interface DealEntry {
  /** The payment's transaction signature; one entry per payment. */
  signature: string
  verdict: 'real' | 'short' | 'fake'
  /** Decimal amount that arrived. For a fake token, the amount of that token. */
  received: string
  /** Decimal amount asked for, when known. */
  expected: string | null
  /** What the user was owed: the real token's symbol, or the asset a fake token imitated. */
  symbol: string
  /** When the payment landed on chain, ISO 8601. */
  at: string
  receipt: { hash: string; memoSignature: string } | null
}

/** Old entries drop off the end, so the stored value stays small. */
export const MAX_DEALS = 200

const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/
const DECIMAL = /^\d+(\.\d+)?$/

/** A list entry for a confirmed result, or null when there is nothing worth keeping (no payment reached the user). */
export function dealFromResult(
  result: WatchResult,
  context: { asset: WitnessAsset; token: RealToken; expected: string | null; now: number },
): DealEntry | null {
  if (result.status !== 'found') return null
  if (result.confirmation !== 'confirmed' && result.confirmation !== 'finalized') return null
  const base = {
    at: new Date(result.blockTime !== null ? result.blockTime * 1000 : context.now).toISOString(),
    expected: context.expected,
    receipt: null,
    signature: result.signature,
  }
  const { verdict } = result
  if (verdict.kind === 'real' || verdict.kind === 'short') {
    return {
      ...base,
      received: formatBaseUnits(verdict.received, context.token.decimals),
      symbol: context.token.symbol,
      verdict: verdict.kind,
    }
  }
  if (verdict.kind === 'fake-token') {
    const [fake] = verdict.received
    if (!fake) return null
    return { ...base, received: formatBaseUnits(fake.amount, fake.decimals), symbol: context.asset, verdict: 'fake' }
  }
  return null
}

/** Newest first. The first verdict kept for a payment wins, so checking it again never loses its receipt. */
export function addDeal(deals: readonly DealEntry[], deal: DealEntry): readonly DealEntry[] {
  if (deals.some((entry) => entry.signature === deal.signature)) return deals
  return [deal, ...deals].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_DEALS)
}

export function addReceipt(
  deals: readonly DealEntry[],
  signature: string,
  receipt: NonNullable<DealEntry['receipt']>,
): readonly DealEntry[] {
  return deals.map((entry) => (entry.signature === signature ? { ...entry, receipt } : entry))
}

function parseReceipt(value: unknown): DealEntry['receipt'] {
  if (typeof value !== 'object' || value === null) return null
  const { hash, memoSignature } = value as Record<string, unknown>
  if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return null
  if (typeof memoSignature !== 'string' || !SIGNATURE.test(memoSignature)) return null
  return { hash, memoSignature }
}

function parseDeal(value: unknown): DealEntry | null {
  if (typeof value !== 'object' || value === null) return null
  const { signature, verdict, received, expected, symbol, at, receipt } = value as Record<string, unknown>
  if (typeof signature !== 'string' || !SIGNATURE.test(signature)) return null
  if (verdict !== 'real' && verdict !== 'short' && verdict !== 'fake') return null
  if (typeof received !== 'string' || !DECIMAL.test(received)) return null
  if (typeof symbol !== 'string' || typeof at !== 'string' || Number.isNaN(Date.parse(at))) return null
  return {
    at,
    expected: typeof expected === 'string' && DECIMAL.test(expected) ? expected : null,
    received,
    receipt: parseReceipt(receipt),
    signature,
    symbol,
    verdict,
  }
}

/** Reads the stored list. Anything unreadable is skipped; it never throws. */
export function parseDeals(raw: string | null): readonly DealEntry[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? value.map(parseDeal).filter((deal) => deal !== null).slice(0, MAX_DEALS) : []
  } catch {
    return []
  }
}
