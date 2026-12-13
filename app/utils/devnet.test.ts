import { describe, expect, it } from 'vitest'
import { explorerTxUrl, isAirdropRateLimited } from './devnet'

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
