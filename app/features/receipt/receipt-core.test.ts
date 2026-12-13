import { describe, expect, it } from 'vitest'
import { canonicalJson, receiptMemo, receiptMessage, receiptShareText, sha256Hex, type DealRecord } from './receipt-core'

const deal: DealRecord = {
  amount: '10',
  currency: 'ARS',
  mint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  rate: 1650,
  recipientWallet: 'i7uUM5uehqFjVdjmmyWHnrcfQ1msbgzrz1fswB2dBYa',
  senderWallet: '3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy',
  side: 'buy',
  timestamp: '2026-12-13T21:00:00.000Z',
  token: 'USDC',
  totals: { fiat: 16500, tokens: '10' },
  txSignature: 'sig',
}

describe('canonicalJson', () => {
  it('sorts keys at every level and drops whitespace', () => {
    expect(canonicalJson({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[3,{"y":2,"z":1}]},"b":1}')
  })

  it('is independent of property order', () => {
    const shuffled = Object.fromEntries(Object.entries(deal).reverse())
    expect(canonicalJson(shuffled)).toBe(canonicalJson(deal))
    expect(canonicalJson(deal).startsWith('{"amount":"10","currency":"ARS","mint":')).toBe(true)
  })

  it('turns undefined into null and refuses NaN', () => {
    expect(canonicalJson({ a: undefined })).toBe('{"a":null}')
    expect(() => canonicalJson({ a: Number.NaN })).toThrow()
  })
})

describe('sha256Hex', () => {
  it('matches the standard test vector', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('changes when any field of the deal changes', async () => {
    const a = await sha256Hex(canonicalJson(deal))
    const b = await sha256Hex(canonicalJson({ ...deal, amount: '10.000001' }))
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toBe(b)
  })
})

describe('signed texts', () => {
  it('uses the same message format as the proxy counterparty endpoint', () => {
    expect(receiptMessage('ab')).toBe('Testigo receipt v1\nsha256:ab')
    expect(receiptMemo('ab')).toBe('testigo-receipt-v1:ab')
  })

  it('builds a share text with the hash, both signatures and links', () => {
    const text = receiptShareText({
      counterparty: { label: 'Demo counterparty', signature: 'CS', signer: deal.senderWallet! },
      deal,
      explorerUrl: (signature) => `https://explorer/${signature}`,
      hash: 'HASH',
      memoSignature: 'MEMO',
      userSignature: 'US',
    })
    expect(text).toContain('SHA-256: HASH')
    expect(text).toContain('Recipient signature: US')
    expect(text).toContain('Demo counterparty (3ZPc')
    expect(text).toContain('Anchored: https://explorer/MEMO')
    expect(text).toContain(canonicalJson(deal))
  })
})
