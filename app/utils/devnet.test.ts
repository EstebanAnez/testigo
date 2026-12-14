import type { Address, Signature } from '@solana/kit'
import { describe, expect, it, vi } from 'vitest'
import {
  explorerTxUrl,
  findMemoSignature,
  isAirdropRateLimited,
  isWalletSessionClosed,
  waitForConfirmation,
} from './devnet'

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

describe('findMemoSignature', () => {
  const owner = 'DRGRxSZyNy8SmfJDdkd3TVkfrNyhTUe3pPkS7QBnkZun' as Address
  const memo = 'testigo-receipt-v1:abc'
  function clientWith(pages: unknown[][]) {
    let call = 0
    const getSignaturesForAddress = vi.fn(() => ({
      send: () => Promise.resolve(pages[Math.min(call++, pages.length - 1)]),
    }))
    return { client: { rpc: { getSignaturesForAddress } } as never, getSignaturesForAddress }
  }

  it('finds the memo once it lands', async () => {
    const { client, getSignaturesForAddress } = clientWith([
      [{ err: null, memo: null, signature: 'other' }],
      [{ err: null, memo: `[54] ${memo}`, signature: 'landed' }],
    ])
    await expect(findMemoSignature(client, owner, memo, { attempts: 3, delayMs: 0 })).resolves.toBe('landed')
    expect(getSignaturesForAddress).toHaveBeenCalledTimes(2)
  })

  it('ignores failed transactions and gives up after the attempts', async () => {
    const { client } = clientWith([
      [{ err: { InstructionError: [0, 'x'] }, memo: `[54] ${memo}`, signature: 'failed' }],
    ])
    await expect(findMemoSignature(client, owner, memo, { attempts: 2, delayMs: 0 })).resolves.toBeNull()
  })
})

describe('isWalletSessionClosed', () => {
  it('matches only the session-closed code', () => {
    expect(
      isWalletSessionClosed(Object.assign(new Error('The wallet session ended'), { code: 'session-closed' })),
    ).toBe(true)
    expect(isWalletSessionClosed(Object.assign(new Error('declined'), { code: 'request-declined' }))).toBe(false)
    expect(isWalletSessionClosed(null)).toBe(false)
  })
})
