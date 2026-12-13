import { useCallback, useEffect, useRef, useState } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { checkReference, type WatchResult } from './witness-chain'
import { isExpired, pollDelayMs, type ExpectedTransfer } from './witness-core'

export type WatchState =
  | { phase: 'waiting'; attempts: number; lastError: boolean }
  | { phase: 'expired' }
  | { phase: 'found'; result: Extract<WatchResult, { status: 'found' }> }

const INITIAL: WatchState = { attempts: 0, lastError: false, phase: 'waiting' }

const settled = (result: Extract<WatchResult, { status: 'found' }>) =>
  result.confirmation === 'confirmed' || result.confirmation === 'finalized'

/**
 * Polls getSignaturesForAddress(reference) with backoff until a payment is confirmed or the request
 * expires. `nudge()` resets the backoff (used right after a simulated payment is sent).
 */
export function useWitnessWatch(expected: ExpectedTransfer | null, createdAt: number) {
  const { client } = useSeekerWallet()
  // Tagged with the request it belongs to, so a new request starts from "waiting" without a reset in the effect.
  const [stored, setStored] = useState<{ owner: unknown; generation: number; state: WatchState } | null>(null)
  const attemptRef = useRef(0)
  const wakeRef = useRef<(() => void) | null>(null)
  const [generation, setGeneration] = useState(0)

  useEffect(() => {
    if (!expected) return
    let cancelled = false
    attemptRef.current = 0
    const setState = (update: WatchState | ((current: WatchState) => WatchState)) =>
      setStored((previous) => {
        const current = previous && previous.owner === expected && previous.generation === generation ? previous.state : INITIAL
        return { generation, owner: expected, state: typeof update === 'function' ? update(current) : update }
      })
    ;(async () => {
      while (!cancelled) {
        let lastError = false
        try {
          const result = await checkReference(client.rpc, expected)
          if (cancelled) return
          if (result.status === 'found') {
            setState({ phase: 'found', result })
            if (settled(result)) return
          }
        } catch {
          lastError = true
        }
        if (cancelled) return
        if (isExpired(createdAt, Date.now())) {
          setState((current) => (current.phase === 'found' ? current : { phase: 'expired' }))
          return
        }
        setState((current) =>
          current.phase === 'found' ? current : { attempts: attemptRef.current + 1, lastError, phase: 'waiting' },
        )
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, pollDelayMs(attemptRef.current++))
          wakeRef.current = () => {
            clearTimeout(timer)
            resolve()
          }
        })
      }
    })()
    return () => {
      cancelled = true
      wakeRef.current?.()
    }
  }, [expected, createdAt, client, generation])

  const state = stored && stored.owner === expected && stored.generation === generation ? stored.state : INITIAL

  const nudge = useCallback(() => {
    attemptRef.current = 0
    wakeRef.current?.()
  }, [])
  /** After "expired": look once more (a late payment still counts) and keep watching briefly. */
  const checkAgain = useCallback(() => setGeneration((value) => value + 1), [])

  return { checkAgain, nudge, state }
}
