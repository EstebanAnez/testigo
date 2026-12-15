import AsyncStorage from '@react-native-async-storage/async-storage'
import { useSyncExternalStore } from 'react'
import { addDeal, addReceipt, parseDeals, type DealEntry } from './deals-core'

const STORAGE_KEY = 'testigo.deals.v1'

/** null until the stored list has been read. */
let deals: readonly DealEntry[] | null = null
const listeners = new Set<() => void>()
/** Changes run one after another, so two quick ones cannot overwrite each other. */
let queue: Promise<unknown> = Promise.resolve()

function change(update: (current: readonly DealEntry[]) => readonly DealEntry[]): Promise<void> {
  const next = queue.then(async () => {
    const current = deals ?? parseDeals(await AsyncStorage.getItem(STORAGE_KEY).catch(() => null))
    const updated = update(current)
    const changed = updated !== current
    if (deals === null || changed) {
      deals = updated
      listeners.forEach((listener) => listener())
    }
    if (changed) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(() => undefined)
  })
  queue = next
  return next
}

export const loadDeals = () => change((current) => current)
export const recordDeal = (deal: DealEntry) => change((current) => addDeal(current, deal))
export const recordReceipt = (signature: string, receipt: NonNullable<DealEntry['receipt']>) =>
  change((current) => addReceipt(current, signature, receipt))
export const clearDeals = () => change(() => [])

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (deals === null) void loadDeals()
  return () => listeners.delete(listener)
}

/** The deals kept on this phone, newest first; null while they load. */
export function useDeals(): readonly DealEntry[] | null {
  return useSyncExternalStore(subscribe, () => deals)
}

/** Test helper: forget the in-memory copy, as a restart would. */
export async function reloadDeals(): Promise<readonly DealEntry[]> {
  await queue
  deals = null
  await loadDeals()
  return deals ?? []
}
