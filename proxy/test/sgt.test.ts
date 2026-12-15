import { SGT_GROUP_ADDRESS, TOKEN_2022_PROGRAM_ADDRESS } from '@solana-mobile/skr-genesis-token'
import { address, getAddressEncoder, type Address } from '@solana/kit'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/create-app.js'
import { TtlCache } from '../src/cache.js'
import { createSgtCheck, type SgtCheck } from '../src/sgt.js'

const WALLET = '3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy'
const MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'

function makeApp(check?: SgtCheck, timeoutMs?: number) {
  let clock = 1_800_000_000_000
  const app = createApp({ cache: new TtlCache(500, () => clock), getApiKey: () => undefined, sgt: { check, timeoutMs } })
  return { advance: (ms: number) => (clock += ms), app }
}

describe('GET /sgt/:address', () => {
  it('reports holders and non-holders, and credits Solana rather than CoinGecko', async () => {
    for (const holds of [true, false]) {
      const response = await makeApp(async () => holds).app.request(`/sgt/${WALLET}`)
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toContain('s-maxage=600')
      expect(await response.json()).toMatchObject({
        data: { address: WALLET, cluster: 'mainnet', holdsSgt: holds },
        source: 'Solana mainnet',
      })
    }
  })

  it('rejects anything that is not an address before touching the RPC', async () => {
    const check = vi.fn(async () => true)
    const { app } = makeApp(check)
    for (const bad of ['abc', `${WALLET}x`, '0'.repeat(44), '1'.repeat(44), '%3Cscript%3E']) {
      const response = await app.request(`/sgt/${bad}`)
      expect(response.status).toBe(400)
    }
    expect(check).not.toHaveBeenCalled()
  })

  it('caches an answer for 10 minutes', async () => {
    const check = vi.fn(async () => true)
    const { advance, app } = makeApp(check)
    await app.request(`/sgt/${WALLET}`)
    await app.request(`/sgt/${WALLET}`)
    expect(check).toHaveBeenCalledTimes(1)
    advance(10 * 60_000 + 1)
    await app.request(`/sgt/${WALLET}`)
    expect(check).toHaveBeenCalledTimes(2)
  })

  it('never reports a failure as "no token", and does not cache it', async () => {
    const check = vi.fn<SgtCheck>().mockRejectedValueOnce(new Error('429 from https://rpc.example/secret')).mockResolvedValueOnce(true)
    const { app } = makeApp(check)
    const failed = await app.request(`/sgt/${WALLET}`)
    expect(failed.status).toBe(503)
    expect(failed.headers.get('cache-control')).toBe('no-store')
    const text = await failed.text()
    expect(text).toContain('sgt_unavailable')
    expect(text).not.toContain('rpc.example')
    expect((await app.request(`/sgt/${WALLET}`)).status).toBe(200)
  })

  it('gives up on a slow RPC and cancels the request', async () => {
    let signal: AbortSignal | undefined
    const { app } = makeApp((_, abort) => {
      signal = abort
      return new Promise(() => undefined)
    }, 20)
    expect((await app.request(`/sgt/${WALLET}`)).status).toBe(503)
    expect(signal?.aborted).toBe(true)
  })

  it('limits requests per IP', async () => {
    const { app } = makeApp(async () => false)
    const call = (ip: string) => app.request(`/sgt/${WALLET}`, { headers: { 'x-real-ip': ip } })
    for (let i = 0; i < 60; i++) expect((await call('1.1.1.1')).status).toBe(200)
    expect((await call('1.1.1.1')).status).toBe(429)
    expect((await call('2.2.2.2')).status).toBe(200)
  })

  it('answers 503 when it is not configured', async () => {
    expect((await makeApp().app.request(`/sgt/${WALLET}`)).status).toBe(503)
  })
})

describe('createSgtCheck', () => {
  /** A Token-2022 mint with MetadataPointer and TokenGroupMember extensions, laid out as on chain. */
  function mintBytes(group: Address) {
    const encoder = getAddressEncoder()
    const data = new Uint8Array(166 + 4 + 64 + 4 + 72)
    const view = new DataView(data.buffer)
    data[165] = 1
    view.setUint16(166, 18, true)
    view.setUint16(168, 64, true)
    data.set(encoder.encode(group), 170 + 32)
    view.setUint16(234, 23, true)
    view.setUint16(236, 72, true)
    data.set(encoder.encode(group), 238 + 32)
    view.setBigUint64(238 + 64, 7n, true)
    return Buffer.from(data).toString('base64')
  }
  const rpc = (group: Address, amount: string) =>
    ({
      getMultipleAccounts: () => ({ send: async () => ({ value: [{ data: [mintBytes(group), 'base64'], owner: TOKEN_2022_PROGRAM_ADDRESS }] }) }),
      getTokenAccountsByOwner: () => ({
        send: async () => ({ value: [{ account: { data: { parsed: { info: { mint: MINT, tokenAmount: { amount } } } } }, pubkey: MINT }] }),
      }),
    }) as unknown as Parameters<typeof createSgtCheck>[0]
  const run = (group: Address, amount: string) => createSgtCheck(rpc(group, amount))(address(WALLET), new AbortController().signal)

  it('accepts a held token of the Seeker group', async () => {
    expect(await run(SGT_GROUP_ADDRESS, '1')).toBe(true)
  })
  it('rejects one that was sent away, and tokens of any other group', async () => {
    expect(await run(SGT_GROUP_ADDRESS, '0')).toBe(false)
    expect(await run(address(MINT), '1')).toBe(false)
  })
})
