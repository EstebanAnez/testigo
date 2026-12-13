import { describe, expect, it, vi } from 'vitest'
import fixture from './fixtures/devnet-usdc-transfer.json'
import { DEVNET_USDC_MINT } from './cluster-config'
import { checkReference, parseMintIdentity, verifyTransactionSignature } from './witness-chain'
import { pollDelayMs, isExpired, senderOf, type ParsedTransactionLike } from './witness-core'

// A real devnet transfer (2LBvVq9f…): 0.001 Circle devnet USDC from 8sh86… to the wallet 75Aj….
const SIGNATURE = '2LBvVq9fkm2rbVsN1sqBHGNGkfieqLWq9UJsGYYH7c4Au8aNy1wiWYdJM2hRczfJwR3VgHCtq3cerPXoyxiJpLGk' // testigo-allow-signature (public devnet transaction)
const RECIPIENT = '75AjMdh7Gn1TLigfze541AVJGJ4TyqBEaRZk3pozfBza'
const SENDER = '8sh86hmWL4ka7U44dFn3U72ZagLsAME4iRMwajfgR8QT'
// The destination token account is in the account keys, so it can stand in for a reference.
const IN_KEYS = 'DeJGcDqExnXDaMc2TX4bG9A5hRQ5SPxszsb37Zq4kNj3'
const OTHER_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'

const call = <T,>(value: T) => ({ send: vi.fn(async () => value) })

function fakeRpc(options: { signatures?: { signature: string; confirmationStatus: string; err: null }[]; tx?: unknown; status?: string }) {
  const rpc = {
    getSignatureStatuses: vi.fn(() => call({ value: [options.status ? { confirmationStatus: options.status } : null] })),
    getSignaturesForAddress: vi.fn(() => call(options.signatures ?? [])),
    getTransaction: vi.fn((_signature: string) => call(options.tx ?? null)),
  }
  // The functions under test take the full kit Rpc type; the fake implements the calls they make.
  return Object.assign(rpc as never, { spies: rpc }) as never as typeof rpc & Parameters<typeof checkReference>[0]
}

describe('checkReference', () => {
  it('keeps waiting while nothing references the request', async () => {
    expect(await checkReference(fakeRpc({}), { amount: 1000n, mint: DEVNET_USDC_MINT, recipient: RECIPIENT, reference: IN_KEYS })).toEqual({ status: 'waiting' })
  })

  it('classifies a real devnet USDC transfer as real dollars and names the sender', async () => {
    const rpc = fakeRpc({ signatures: [{ confirmationStatus: 'confirmed', err: null, signature: SIGNATURE }], tx: fixture })
    const result = await checkReference(rpc, { amount: 1000n, mint: DEVNET_USDC_MINT, recipient: RECIPIENT, reference: IN_KEYS })
    expect(result).toMatchObject({ confirmation: 'confirmed', sender: SENDER, signature: SIGNATURE, status: 'found', verdict: { kind: 'real', received: 1000n } })
  })

  it('reports a short payment against a larger request', async () => {
    const rpc = fakeRpc({ signatures: [{ confirmationStatus: 'finalized', err: null, signature: SIGNATURE }], tx: fixture })
    const result = await checkReference(rpc, { amount: 5000n, mint: DEVNET_USDC_MINT, recipient: RECIPIENT, reference: IN_KEYS })
    expect(result).toMatchObject({ verdict: { kind: 'short', missing: 4000n, received: 1000n } })
  })

  it('reports a fake token when the expected mint is a different one', async () => {
    const rpc = fakeRpc({ signatures: [{ confirmationStatus: 'confirmed', err: null, signature: SIGNATURE }], tx: fixture })
    const result = await checkReference(rpc, { amount: 1000n, mint: OTHER_MINT, recipient: RECIPIENT, reference: IN_KEYS })
    expect(result).toMatchObject({ sender: SENDER, verdict: { kind: 'fake-token', received: [{ amount: 1000n, mint: DEVNET_USDC_MINT }] } })
  })

  it('uses the oldest signature when several reference the request', async () => {
    const rpc = fakeRpc({
      signatures: [
        { confirmationStatus: 'confirmed', err: null, signature: 'newer' },
        { confirmationStatus: 'confirmed', err: null, signature: SIGNATURE },
      ],
      tx: fixture,
    })
    await checkReference(rpc, { amount: 1000n, mint: DEVNET_USDC_MINT, recipient: RECIPIENT, reference: IN_KEYS })
    expect(rpc.getTransaction.mock.calls[0]![0]).toBe(SIGNATURE)
  })
})

describe('verifyTransactionSignature', () => {
  it('verifies a pasted signature without needing a reference', async () => {
    const rpc = fakeRpc({ status: 'finalized', tx: fixture })
    const result = await verifyTransactionSignature(rpc, SIGNATURE, { amount: 1000n, mint: DEVNET_USDC_MINT, recipient: RECIPIENT })
    expect(result).toMatchObject({ confirmation: 'finalized', status: 'found', verdict: { kind: 'real' } })
  })

  it('says nothing was received when the wallet is not the recipient', async () => {
    const rpc = fakeRpc({ status: 'finalized', tx: fixture })
    const result = await verifyTransactionSignature(rpc, SIGNATURE, { amount: 1000n, mint: DEVNET_USDC_MINT, recipient: SENDER })
    expect(result).toMatchObject({ verdict: { kind: 'nothing-received' } })
  })

  it('reports a signature the cluster does not know', async () => {
    expect(await verifyTransactionSignature(fakeRpc({}), SIGNATURE, { amount: 1n, mint: DEVNET_USDC_MINT, recipient: RECIPIENT })).toEqual({ status: 'not-found' })
  })
})

describe('Token-2022 transfers', () => {
  it('are classified from owner balances like classic tokens', () => {
    const program = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
    const tx: ParsedTransactionLike = {
      meta: {
        err: null,
        postTokenBalances: [
          { accountIndex: 1, mint: 'Impostor', owner: SENDER, uiTokenAmount: { amount: '90', decimals: 6 }, programId: program } as never,
          { accountIndex: 2, mint: 'Impostor', owner: RECIPIENT, uiTokenAmount: { amount: '10', decimals: 6 }, programId: program } as never,
        ],
        preTokenBalances: [{ accountIndex: 1, mint: 'Impostor', owner: SENDER, uiTokenAmount: { amount: '100', decimals: 6 } }],
      },
      transaction: { message: { accountKeys: [SENDER, IN_KEYS] } },
    }
    expect(senderOf(tx, 'Impostor')).toBe(SENDER)
  })
})

describe('parseMintIdentity', () => {
  it('reads the Token-2022 metadata name and symbol', () => {
    const identity = parseMintIdentity('Impostor', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', {
      parsed: { info: { decimals: 6, extensions: [{ extension: 'metadataPointer' }, { extension: 'tokenMetadata', state: { name: 'Tether USD', symbol: 'USDT' } }] } },
    })
    expect(identity).toEqual({ decimals: 6, mint: 'Impostor', name: 'Tether USD', program: 'token-2022', symbol: 'USDT' })
  })

  it('handles classic mints without metadata', () => {
    expect(parseMintIdentity(DEVNET_USDC_MINT, 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', { parsed: { info: { decimals: 6 } } })).toMatchObject({ name: null, program: 'token' })
  })
})

describe('polling', () => {
  it('backs off from 1.5 s up to 8 s', () => {
    expect([0, 1, 2, 3, 4, 5, 10].map(pollDelayMs)).toEqual([1500, 2250, 3375, 5063, 7594, 8000, 8000])
  })

  it('expires a request after 15 minutes', () => {
    expect(isExpired(0, 14 * 60_000)).toBe(false)
    expect(isExpired(0, 15 * 60_000)).toBe(true)
  })
})
