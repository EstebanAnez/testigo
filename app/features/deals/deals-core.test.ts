import { describe, expect, it } from 'vitest'
import { CLUSTER_TOKENS } from '@/features/witness/cluster-config'
import type { WatchResult } from '@/features/witness/witness-chain'
import type { WitnessVerdict } from '@/features/witness/witness-core'
import { addDeal, addReceipt, dealFromResult, MAX_DEALS, parseDeals, type DealEntry } from './deals-core'

const signature = (n: number) => String(n).replace(/0/g, 'a').padStart(88, 'x')
const context = { asset: 'USDT', expected: '1', now: 1_765_000_000_000, token: CLUSTER_TOKENS.devnet.real.USDT } as const
const found = (verdict: WitnessVerdict, patch: object = {}): WatchResult => ({
  blockTime: 1_765_776_098,
  confirmation: 'confirmed',
  sender: null,
  signature: signature(1),
  status: 'found',
  verdict,
  ...patch,
})
const deal = (n: number, patch: Partial<DealEntry> = {}): DealEntry => ({
  at: new Date(1_765_000_000_000 + n * 1000).toISOString(),
  expected: '1',
  received: '1',
  receipt: null,
  signature: signature(n),
  symbol: 'USDC',
  verdict: 'real',
  ...patch,
})
const receipt = { hash: 'ab'.repeat(32), memoSignature: signature(99) }

describe('dealFromResult', () => {
  it('keeps real, short and fake results', () => {
    expect(dealFromResult(found({ extra: 0n, kind: 'real', received: 1_000_000n }), context)).toEqual({
      at: '2025-12-15T05:21:38.000Z',
      expected: '1',
      received: '1',
      receipt: null,
      signature: signature(1),
      symbol: 'USDC',
      verdict: 'real',
    })
    expect(dealFromResult(found({ kind: 'short', missing: 200_000n, received: 800_000n }), context)).toMatchObject({ received: '0.8', verdict: 'short' })
    const fake = found({ kind: 'fake-token', received: [{ amount: 1_500_000_000n, decimals: 9, mint: 'x' }] })
    // The fake's own decimals count, and it is listed under the asset it imitated.
    expect(dealFromResult(fake, context)).toMatchObject({ received: '1.5', symbol: 'USDT', verdict: 'fake' })
  })

  it('skips unconfirmed results and payments that moved nothing', () => {
    const real = { extra: 0n, kind: 'real', received: 1n } as const
    expect(dealFromResult(found(real, { confirmation: 'processed' }), context)).toBeNull()
    expect(dealFromResult(found(real, { confirmation: null }), context)).toBeNull()
    expect(dealFromResult({ status: 'waiting' }, context)).toBeNull()
    expect(dealFromResult(found({ error: 'x', kind: 'failed' }), context)).toBeNull()
    expect(dealFromResult(found({ kind: 'nothing-received' }), context)).toBeNull()
  })

  it('uses the phone clock when the block has no time', () => {
    const entry = dealFromResult(found({ extra: 0n, kind: 'real', received: 1n }, { blockTime: null }), context)
    expect(entry?.at).toBe(new Date(context.now).toISOString())
  })
})

describe('addDeal and addReceipt', () => {
  it('sorts newest first and keeps one entry per payment', () => {
    const list = addDeal(addDeal([], deal(2)), deal(1))
    expect(list.map((entry) => entry.signature)).toEqual([signature(2), signature(1)])
    const withReceipt = addReceipt(list, signature(1), receipt)
    expect(withReceipt[1]!.receipt).toEqual(receipt)
    expect(withReceipt[0]!.receipt).toBeNull()
    // Seeing the same payment again must not drop the receipt.
    expect(addDeal(withReceipt, deal(1))).toBe(withReceipt)
  })

  it('drops the oldest past the limit', () => {
    let list: readonly DealEntry[] = []
    for (let n = 1; n <= MAX_DEALS + 5; n++) list = addDeal(list, deal(n))
    expect(list).toHaveLength(MAX_DEALS)
    expect(list[0]!.signature).toBe(signature(MAX_DEALS + 5))
  })
})

describe('parseDeals', () => {
  it('round-trips the list', () => {
    const list = [deal(2, { receipt }), deal(1, { expected: null, verdict: 'short' })]
    expect(parseDeals(JSON.stringify(list))).toEqual(list)
  })

  it('survives missing, broken and tampered storage', () => {
    expect(parseDeals(null)).toEqual([])
    expect(parseDeals('{')).toEqual([])
    expect(parseDeals('{"a":1}')).toEqual([])
    const bad = [null, 7, deal(1, { signature: 'javascript:alert(1)' }), { ...deal(1), verdict: 'ok' }, { ...deal(1), at: 'soon' }, { ...deal(1), received: '1e9' }]
    expect(parseDeals(JSON.stringify(bad))).toEqual([])
    const brokenReceipt = { ...deal(1), receipt: { hash: 'zz', memoSignature: signature(2) } }
    expect(parseDeals(JSON.stringify([brokenReceipt]))[0]!.receipt).toBeNull()
  })
})
