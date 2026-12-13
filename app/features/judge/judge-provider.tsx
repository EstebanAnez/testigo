import AsyncStorage from '@react-native-async-storage/async-storage'
import { address, type Signature } from '@solana/kit'
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { waitForConfirmation } from '@/utils/devnet'
import { demoApi, ProxyError } from '@/utils/proxy-client'

/** Under this the judge's wallet cannot pay the receipt memo fee, so judge mode tops it up once. */
export const AUTO_FUND_BELOW_LAMPORTS = 10_000_000n // 0.01 SOL

export type FundState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'funding' }
  | { kind: 'funded'; signature: string }
  | { kind: 'has-sol'; lamports: bigint }
  | { kind: 'failed'; code: string }

interface JudgeContextValue {
  fund: FundState
  retryFund: () => void
}

const IDLE: FundState = { kind: 'idle' }

const JudgeContext = createContext<JudgeContextValue>({ fund: { kind: 'idle' }, retryFund: () => undefined })

const storageKey = (wallet: string) => `testigo.autofund.v1.${wallet}`

/**
 * Judge mode helper: on first connect, a wallet with under 0.01 devnet SOL gets 0.02 SOL from the
 * proxy's demo payer, so a judge's empty Fake Wallet can pay fees. The proxy allows it once per wallet.
 */
export function JudgeProvider({ children }: PropsWithChildren) {
  const { account, client } = useSeekerWallet()
  const { judgeMode } = usePreferences()
  // Tagged with the wallet it belongs to, so switching wallets never shows the previous wallet's status.
  const [stored, setStored] = useState<{ wallet: string; state: FundState } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const wallet = account?.address

  useEffect(() => {
    if (!wallet || !judgeMode) return
    let cancelled = false
    const set = (next: FundState) => {
      if (!cancelled) setStored({ state: next, wallet })
    }
    ;(async () => {
      set({ kind: 'checking' })
      const { value } = await client.rpc.getBalance(address(wallet)).send()
      const lamports = BigInt(value)
      if (lamports >= AUTO_FUND_BELOW_LAMPORTS) return set({ kind: 'has-sol', lamports })
      set({ kind: 'funding' })
      const { signature } = await demoApi.fund(wallet)
      await waitForConfirmation(client, signature as Signature)
      await AsyncStorage.setItem(storageKey(wallet), signature).catch(() => undefined)
      set({ kind: 'funded', signature })
    })().catch((error: unknown) => {
      set({ code: error instanceof ProxyError ? error.code : 'network', kind: 'failed' })
    })
    return () => {
      cancelled = true
    }
  }, [wallet, judgeMode, client, attempt])

  const retryFund = useCallback(() => setAttempt((value) => value + 1), [])
  const fund: FundState = wallet && judgeMode && stored?.wallet === wallet ? stored.state : IDLE
  const value = useMemo(() => ({ fund, retryFund }), [fund, retryFund])
  return <JudgeContext.Provider value={value}>{children}</JudgeContext.Provider>
}

export function useJudge() {
  return useContext(JudgeContext)
}
