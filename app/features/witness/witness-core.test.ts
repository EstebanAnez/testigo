import { describe, expect, it } from 'vitest'
import {
  classifyTransfer,
  encodeTransferRequestUrl,
  formatBaseUnits,
  parseTransferRequestUrl,
  toBaseUnits,
  type ParsedTransactionLike,
  type TokenBalanceLike,
} from './witness-core'

const USDC = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'
const FAKE = 'FakeUsdt1111111111111111111111111111111111'
const RECIPIENT = 'Recipient111111111111111111111111111111111'
const SENDER = 'Sender1111111111111111111111111111111111111'
const REFERENCE = 'Reference11111111111111111111111111111111111'.slice(0, 44)

function balance(accountIndex: number, mint: string, owner: string, amount: string): TokenBalanceLike {
  return { accountIndex, mint, owner, uiTokenAmount: { amount, decimals: 6 } }
}

function tx(pre: TokenBalanceLike[], post: TokenBalanceLike[], options: { err?: unknown; withReference?: boolean } = {}) {
  const keys = [SENDER, 'srcAta', 'dstAta', USDC]
  if (options.withReference !== false) keys.push(REFERENCE)
  return {
    meta: { err: options.err ?? null, postTokenBalances: post, preTokenBalances: pre },
    transaction: { message: { accountKeys: keys.map((pubkey) => ({ pubkey })) } },
  } satisfies ParsedTransactionLike
}

const expected = { amount: 1_500_000n, mint: USDC, recipient: RECIPIENT, reference: REFERENCE }

describe('toBaseUnits / formatBaseUnits', () => {
  it('round trips decimal amounts', () => {
    expect(toBaseUnits('1.5', 6)).toBe(1_500_000n)
    expect(toBaseUnits('200', 6)).toBe(200_000_000n)
    expect(toBaseUnits('0.000001', 6)).toBe(1n)
    expect(formatBaseUnits(1_500_000n, 6)).toBe('1.5')
    expect(formatBaseUnits(200_000_000n, 6)).toBe('200')
    expect(formatBaseUnits(1n, 6)).toBe('0.000001')
  })

  it('rejects more decimals than the token has and non-numbers', () => {
    expect(() => toBaseUnits('0.0000001', 6)).toThrow()
    expect(() => toBaseUnits('1,5', 6)).toThrow()
    expect(() => toBaseUnits('-1', 6)).toThrow()
  })
})

describe('transfer request URLs', () => {
  it('encodes the Solana Pay fields in spec order with URL-encoded text', () => {
    const url = encodeTransferRequestUrl({
      amount: '200',
      label: 'Testigo',
      message: 'Venta 200 USDT',
      recipient: RECIPIENT,
      references: [REFERENCE],
      splToken: USDC,
    })
    expect(url).toBe(
      `solana:${RECIPIENT}?amount=200&spl-token=${USDC}&reference=${REFERENCE}&label=Testigo&message=Venta%20200%20USDT`,
    )
    expect(parseTransferRequestUrl(url)).toEqual({
      amount: '200',
      label: 'Testigo',
      message: 'Venta 200 USDT',
      recipient: RECIPIENT,
      references: [REFERENCE],
      splToken: USDC,
    })
  })

  it('refuses scientific notation, bad addresses and non-solana URLs', () => {
    expect(() => encodeTransferRequestUrl({ amount: '1e3', recipient: RECIPIENT })).toThrow()
    expect(() => encodeTransferRequestUrl({ recipient: 'not-an-address' })).toThrow()
    expect(() => parseTransferRequestUrl('https://example.com')).toThrow()
  })
})

describe('classifyTransfer', () => {
  it('recognizes real dollars: right mint, full amount', () => {
    const verdict = classifyTransfer(
      tx([balance(2, USDC, RECIPIENT, '0')], [balance(2, USDC, RECIPIENT, '1500000')]),
      expected,
    )
    expect(verdict).toEqual({ extra: 0n, kind: 'real', received: 1_500_000n })
  })

  it('counts an account created in the same transaction (no pre balance)', () => {
    const verdict = classifyTransfer(tx([], [balance(2, USDC, RECIPIENT, '1500000')]), expected)
    expect(verdict.kind).toBe('real')
  })

  it('accepts an overpayment and reports the extra', () => {
    const verdict = classifyTransfer(tx([], [balance(2, USDC, RECIPIENT, '2000000')]), expected)
    expect(verdict).toEqual({ extra: 500_000n, kind: 'real', received: 2_000_000n })
  })

  it('flags a short payment with the missing amount', () => {
    const verdict = classifyTransfer(
      tx([balance(2, USDC, RECIPIENT, '100')], [balance(2, USDC, RECIPIENT, '1000100')]),
      expected,
    )
    expect(verdict).toEqual({ kind: 'short', missing: 500_000n, received: 1_000_000n })
  })

  it('flags a fake token even when the amount matches', () => {
    const verdict = classifyTransfer(tx([], [balance(2, FAKE, RECIPIENT, '1500000')]), expected)
    expect(verdict).toEqual({ kind: 'fake-token', received: [{ amount: 1_500_000n, decimals: 6, mint: FAKE }] })
  })

  it('ignores balance changes of accounts the recipient does not own', () => {
    const verdict = classifyTransfer(
      tx([balance(1, USDC, SENDER, '5000000')], [balance(1, USDC, SENDER, '3500000')]),
      expected,
    )
    expect(verdict).toEqual({ kind: 'nothing-received' })
  })

  it('reports failed transactions', () => {
    const verdict = classifyTransfer(tx([], [], { err: { InstructionError: [0, 'Custom'] } }), expected)
    expect(verdict.kind).toBe('failed')
  })

  it('refuses a transaction that does not include the reference', () => {
    const verdict = classifyTransfer(
      tx([], [balance(2, USDC, RECIPIENT, '1500000')], { withReference: false }),
      expected,
    )
    expect(verdict).toEqual({ kind: 'reference-missing' })
  })
})
