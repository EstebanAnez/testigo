import type { Signature } from '@solana/kit'
import { describe, expect, it, vi } from 'vitest'
import { explorerTxUrl, isAirdropRateLimited, waitForConfirmation } from './devnet'

describe('isAirdropRateLimited', () => {
  it('detects HTTP 429 errors', () => {
    expect(isAirdropRateLimited(new Error('HTTP error (429): Too Many Requests'))).toBe(true)
  })

  it('detects the devnet faucet limit message in an error context', () => {
    const error = Object.assign(new Error('JSON-RPC error'), {
      context: { __serverMessage: "airdrop request limit reached. You've either reached your airdrop limit today" },
    })
    expect(isAirdropRateLimited(error)).toBe(true)
  })

  it('treats the closed public devnet faucet (HTTP 410) as a faucet fallback case', () => {
    const error = Object.assign(new Error('HTTP error (410): Gone'), {
      context: { message: 'The RPC faucet is closed on this cluster. Request test SOL at https://faucet.solana.com' },
    })
    expect(isAirdropRateLimited(error)).toBe(true)
  })

  it('survives bigint values in the context', () => {
    const error = Object.assign(new Error('Something else'), { context: { lamports: 1n } })
    expect(isAirdropRateLimited(error)).toBe(false)
  })

  it('does not flag unrelated errors', () => {
    expect(isAirdropRateLimited(new Error('Network request failed'))).toBe(false)
  })
})

describe('explorerTxUrl', () => {
  it('points at devnet', () => {
    expect(explorerTxUrl('abc')).toBe('https://explorer.solana.com/tx/abc?cluster=devnet')
  })
})

describe('waitForConfirmation', () => {
  it('keeps polling after a transient network error', async () => {
    vi.useFakeTimers()
    let calls = 0
    const client = {
      rpc: {
        getSignatureStatuses: () => ({
          send: async () => {
            calls += 1
            if (calls === 1) throw new Error('fetch failed: UnknownHostException')
            return { value: [{ confirmationStatus: 'confirmed', err: null }] }
          },
        }),
      },
    } as unknown as Parameters<typeof waitForConfirmation>[0]
    const result = waitForConfirmation(client, 'sig' as Signature)
    await vi.advanceTimersByTimeAsync(2_000)
    await expect(result).resolves.toBe('confirmed')
    expect(calls).toBe(2)
    vi.useRealTimers()
  })
})
