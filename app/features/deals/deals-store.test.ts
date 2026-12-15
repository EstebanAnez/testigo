import AsyncStorage from '@react-native-async-storage/async-storage'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DealEntry } from './deals-core'
import { clearDeals, recordDeal, recordReceipt, reloadDeals } from './deals-store'

const deal = (letter: string): DealEntry => ({
  at: '2026-12-15T05:21:38.000Z',
  expected: '1',
  received: '1',
  receipt: null,
  signature: letter.repeat(88),
  symbol: 'USDC',
  verdict: 'real',
})

beforeEach(async () => {
  await AsyncStorage.clear()
  await reloadDeals()
})

describe('deals store', () => {
  it('keeps deals and receipts across a restart', async () => {
    // Not awaited one by one: quick changes must not overwrite each other.
    await Promise.all([recordDeal(deal('a')), recordDeal(deal('b')), recordReceipt('a'.repeat(88), { hash: 'cd'.repeat(32), memoSignature: 'm'.repeat(88) })])
    const deals = await reloadDeals()
    expect(deals).toHaveLength(2)
    expect(deals.find((entry) => entry.signature.startsWith('a'))!.receipt!.hash).toBe('cd'.repeat(32))
  })

  it('adds to what is already stored instead of replacing it', async () => {
    await AsyncStorage.setItem('testigo.deals.v1', JSON.stringify([deal('a')]))
    await reloadDeals()
    await recordDeal(deal('b'))
    expect(await reloadDeals()).toHaveLength(2)
  })

  it('clears everything', async () => {
    await recordDeal(deal('a'))
    await clearDeals()
    expect(await reloadDeals()).toEqual([])
    expect(await AsyncStorage.getItem('testigo.deals.v1')).toBe('[]')
  })
})
