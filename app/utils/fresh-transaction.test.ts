import {
  type Base64EncodedWireTransaction,
  type Signature,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
  SOLANA_ERROR__TRANSACTION_ERROR__BLOCKHASH_NOT_FOUND,
  SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_FEE,
  SolanaError,
} from '@solana/kit'
import { describe, expect, it, vi } from 'vitest'
import { signAndSubmitFresh, type SignedTransaction, submitUntilConfirmed, TransactionExpiredError } from './fresh-transaction'

const signed = (name: string): SignedTransaction => ({
  lastValidBlockHeight: 150n,
  signature: name as Signature,
  wire: `${name}-wire` as Base64EncodedWireTransaction,
})
const walletError = (code: string) => Object.assign(new Error(code), { code })

describe('signAndSubmitFresh', () => {
  it('asks the wallet once when the first transaction lands', async () => {
    const sign = vi.fn().mockResolvedValue(signed('a'))
    await expect(signAndSubmitFresh(sign, async ({ signature }) => signature)).resolves.toBe('a')
    expect(sign).toHaveBeenCalledOnce()
  })

  it.each(['transaction-expired', 'session-closed', 'wallet-error'])('rebuilds and resends once after %s', async (code) => {
    const sign = vi.fn().mockResolvedValueOnce(signed('old')).mockResolvedValueOnce(signed('fresh'))
    const submit = vi
      .fn<(tx: SignedTransaction) => Promise<Signature>>()
      .mockRejectedValueOnce(walletError(code))
      .mockImplementation(async ({ signature }) => signature)
    await expect(signAndSubmitFresh(sign, submit)).resolves.toBe('fresh')
    expect(sign).toHaveBeenCalledTimes(2)
  })

  it('reports that nothing was sent only after the second attempt also fails', async () => {
    const sign = vi.fn().mockImplementation(async () => signed('a'))
    const submit = vi.fn().mockImplementation(async () => {
      throw new TransactionExpiredError()
    })
    await expect(signAndSubmitFresh(sign, submit)).rejects.toMatchObject({
      code: 'transaction-expired',
      name: 'Error',
      message: 'The transaction was not sent',
    })
    expect(sign).toHaveBeenCalledTimes(2)
  })

  it.each(['request-declined', 'cancelled'])('does not ask again after %s', async (code) => {
    const sign = vi.fn().mockRejectedValue(walletError(code))
    await expect(signAndSubmitFresh(sign, vi.fn())).rejects.toMatchObject({ code })
    expect(sign).toHaveBeenCalledOnce()
  })
})

describe('submitUntilConfirmed', () => {
  const preflight = (cause: SolanaError) =>
    new SolanaError(SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE, {
      cause,
    } as never)
  const confirmed = { confirmationStatus: 'confirmed', err: null }

  function client(options: { heights?: bigint[]; send?: () => Promise<unknown>; statuses?: unknown[] }) {
    const heights = options.heights ?? [100n]
    const statuses = options.statuses ?? [confirmed]
    const next = <T>(list: T[]) => (list.length > 1 ? list.shift()! : list[0]!)
    const sendTransaction = vi.fn(() => ({ send: options.send ?? (async () => 'a') }))
    return {
      rpc: {
        getBlockHeight: () => ({ send: async () => next(heights) }),
        getSignatureStatuses: () => ({ send: async () => ({ value: [next(statuses)] }) }),
        sendTransaction,
      },
    } as unknown as Parameters<typeof submitUntilConfirmed>[0] & { rpc: { sendTransaction: typeof sendTransaction } }
  }

  it('resends the same bytes until the transaction is confirmed', async () => {
    const fake = client({ statuses: [null, { confirmationStatus: 'processed', err: null }, confirmed] })
    await expect(submitUntilConfirmed(fake, signed('a'), { pollMs: 1 })).resolves.toBe('a')
    expect(fake.rpc.sendTransaction).toHaveBeenCalledTimes(3)
  })

  it('says expired once the chain is past the last valid block without it', async () => {
    const send = async () => {
      throw preflight(new SolanaError(SOLANA_ERROR__TRANSACTION_ERROR__BLOCKHASH_NOT_FOUND))
    }
    const fake = client({ heights: [150n, 151n], send, statuses: [null] })
    await expect(submitUntilConfirmed(fake, signed('a'), { pollMs: 1 })).rejects.toBeInstanceOf(TransactionExpiredError)
    expect(fake.rpc.sendTransaction).toHaveBeenCalledTimes(2)
  })

  it('never calls a landed transaction expired', async () => {
    const fake = client({ heights: [151n], statuses: [confirmed] })
    await expect(submitUntilConfirmed(fake, signed('a'), { pollMs: 1 })).resolves.toBe('a')
  })

  it('stops at once when the cluster rejects it for another reason', async () => {
    const error = preflight(new SolanaError(SOLANA_ERROR__TRANSACTION_ERROR__INSUFFICIENT_FUNDS_FOR_FEE))
    const fake = client({ send: async () => Promise.reject(error), statuses: [null] })
    await expect(submitUntilConfirmed(fake, signed('a'), { pollMs: 1 })).rejects.toBe(error)
    expect(fake.rpc.sendTransaction).toHaveBeenCalledOnce()
  })

  it('reports the network error when nothing could be sent', async () => {
    const fake = client({ send: async () => Promise.reject(new Error('Network request failed')), statuses: [null] })
    await expect(submitUntilConfirmed(fake, signed('a'), { pollMs: 1, timeoutMs: 20 })).rejects.toThrow('Network request failed')
  })
})
