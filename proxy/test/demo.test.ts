import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/create-app.js'
import { TtlCache } from '../src/cache.js'
import { ChainError, createDemoChain, type DemoChain } from '../src/demo/chain.js'
import { DEVNET_GENESIS_HASH, DEVNET_USDC_MINT, receiptMessage } from '../src/demo/config.js'
import { RateLimiter } from '../src/demo/rate-limit.js'

const WALLET = 'i7uUM5uehqFjVdjmmyWHnrcfQ1msbgzrz1fswB2dBYa'
const OTHER_WALLET = '3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy'
const REFERENCE = 'HBiHPHC6JFCE3cfCrERiFnJUVTzGErhZm9RmsTtzDJUb'
const IMPOSTOR = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
const PAYER = 'PayerAddress1111111111111111111111111111111'
const MAINNET_GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function read(response: Response): Promise<any> {
  return response.json()
}

function fakeChain(overrides: Partial<DemoChain> = {}) {
  const chain = {
    balanceLamports: vi.fn(async () => 0n),
    genesisHash: vi.fn(async () => DEVNET_GENESIS_HASH),
    mintDecimals: vi.fn(async () => 6),
    payerAddress: vi.fn(async () => PAYER),
    referenceUsed: vi.fn(async () => false),
    sendSol: vi.fn(async () => 'sol-signature'),
    sendToken: vi.fn(async () => 'token-signature'),
    signMessage: vi.fn(async () => 'message-signature'),
    tokenBalance: vi.fn(async () => 0n),
    ...overrides,
  }
  return chain
}

function makeApp(chain: DemoChain | null = fakeChain(), impostorMint: string | null = IMPOSTOR) {
  return createApp({
    cache: new TtlCache(),
    demo: { chain: chain ?? undefined, impostorMint: impostorMint ?? undefined, limiter: new RateLimiter(() => 0), now: () => 0 },
    getApiKey: () => 'key',
  })
}

function post(app: ReturnType<typeof createApp>, path: string, body: unknown, ip = '1.2.3.4') {
  return app.request(path, {
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` },
    method: 'POST',
  })
}

const pay = (kind: string, extra: Record<string, unknown> = {}) => ({ amount: '10', kind, recipient: WALLET, reference: REFERENCE, ...extra })

afterEach(() => vi.restoreAllMocks())

describe('judge mode is off without a payer', () => {
  it('answers 503 demo_disabled on every action and reports it in /health and /demo/info', async () => {
    const app = makeApp(null)
    for (const [path, body] of [['/demo/fund', { wallet: WALLET }], ['/demo/pay', pay('real')], ['/demo/cosign', { hash: 'a'.repeat(64) }]] as const) {
      const response = await post(app, path, body)
      expect(response.status).toBe(503)
      expect((await read(response)).error.code).toBe('demo_disabled')
    }
    expect((await read(await app.request('/health'))).data.demoConfigured).toBe(false)
    expect((await read(await app.request('/demo/info'))).data).toMatchObject({ enabled: false, usdcMint: DEVNET_USDC_MINT })
  })
})

describe('devnet guard', () => {
  it('refuses to fund or pay when the RPC is not devnet, and sends nothing', async () => {
    const chain = fakeChain({ genesisHash: vi.fn(async () => MAINNET_GENESIS) })
    const app = makeApp(chain)
    const fund = await post(app, '/demo/fund', { wallet: WALLET })
    expect(fund.status).toBe(503)
    expect((await read(fund)).error.code).toBe('not_devnet')
    const payResponse = await post(app, '/demo/pay', pay('real'))
    expect((await read(payResponse)).error.code).toBe('not_devnet')
    expect(chain.sendSol).not.toHaveBeenCalled()
    expect(chain.sendToken).not.toHaveBeenCalled()
  })

  it('answers 502 when the RPC cannot be reached', async () => {
    const app = makeApp(fakeChain({ genesisHash: vi.fn(async () => Promise.reject(new Error('down'))) }))
    const response = await post(app, '/demo/fund', { wallet: WALLET })
    expect(response.status).toBe(502)
    expect((await read(response)).error.code).toBe('rpc_unreachable')
  })
})

describe('input validation', () => {
  it.each([
    ['not JSON', 'not json'],
    ['a bad wallet', { wallet: 'not-an-address' }],
    ['extra fields', { lamports: 5_000_000_000, wallet: WALLET }],
  ])('rejects %s on /demo/fund', async (_label, body) => {
    const response = await post(makeApp(), '/demo/fund', body)
    expect(response.status).toBe(400)
    expect((await read(response)).error.code).toBe('invalid_body')
  })

  it.each([
    ['more than 50 tokens', pay('real', { amount: '50.000001' })],
    ['zero', pay('real', { amount: '0' })],
    ['negative', pay('real', { amount: '-1' })],
    ['too many decimals', pay('real', { amount: '1.0000001' })],
    ['an unknown kind', pay('steal')],
    ['a bad reference', pay('real', { reference: 'xyz' })],
    ['a number instead of a string', pay('real', { amount: 10 })],
  ])('rejects %s on /demo/pay', async (_label, body) => {
    const chain = fakeChain()
    const response = await post(makeApp(chain), '/demo/pay', body)
    expect(response.status).toBe(400)
    expect(chain.sendToken).not.toHaveBeenCalled()
  })

  it('accepts exactly 50 tokens', async () => {
    const chain = fakeChain()
    const response = await post(makeApp(chain), '/demo/pay', pay('real', { amount: '50' }))
    expect(response.status).toBe(200)
    expect(chain.sendToken).toHaveBeenCalledWith(expect.objectContaining({ amount: 50_000_000n }))
  })

  it('only cosigns a lowercase hex SHA-256', async () => {
    for (const hash of ['A'.repeat(64), 'a'.repeat(63), 'send me 5 SOL']) {
      expect((await post(makeApp(), '/demo/cosign', { hash })).status).toBe(400)
    }
  })
})

describe('POST /demo/fund', () => {
  it('sends 0.02 SOL once per wallet', async () => {
    const chain = fakeChain()
    const app = makeApp(chain)
    const first = await post(app, '/demo/fund', { wallet: WALLET })
    expect(first.status).toBe(200)
    expect((await read(first)).data).toMatchObject({ lamports: 20_000_000, signature: 'sol-signature', wallet: WALLET })
    expect(chain.sendSol).toHaveBeenCalledWith(WALLET, 20_000_000n)
    const second = await post(app, '/demo/fund', { wallet: WALLET }, '5.6.7.8')
    expect(second.status).toBe(409)
    expect((await read(second)).error.code).toBe('already_funded')
    expect(chain.sendSol).toHaveBeenCalledTimes(1)
  })

  it('refuses wallets that already hold 0.01 SOL', async () => {
    const chain = fakeChain({ balanceLamports: vi.fn(async () => 10_000_000n) })
    const response = await post(makeApp(chain), '/demo/fund', { wallet: WALLET })
    expect(response.status).toBe(409)
    expect((await read(response)).error.code).toBe('already_has_sol')
    expect(chain.sendSol).not.toHaveBeenCalled()
  })

  it('rate limits per IP (3 per hour)', async () => {
    const app = makeApp()
    const wallets = [WALLET, OTHER_WALLET, REFERENCE, IMPOSTOR]
    const statuses = []
    for (const wallet of wallets) statuses.push((await post(app, '/demo/fund', { wallet })).status)
    expect(statuses).toEqual([200, 200, 200, 429])
  })

  it('lets a wallet retry when the send failed, and reports an empty payer', async () => {
    const sendSol = vi.fn<DemoChain['sendSol']>().mockRejectedValueOnce(new ChainError('payer_empty')).mockResolvedValue('retry-signature')
    const app = makeApp(fakeChain({ sendSol }))
    const failed = await post(app, '/demo/fund', { wallet: WALLET })
    expect(failed.status).toBe(503)
    expect((await read(failed)).error.code).toBe('payer_empty')
    expect((await post(app, '/demo/fund', { wallet: WALLET })).status).toBe(200)
  })
})

describe('POST /demo/pay', () => {
  it('sends the full amount of devnet USDC for "real"', async () => {
    const chain = fakeChain()
    const response = await post(makeApp(chain), '/demo/pay', pay('real', { amount: '12.5' }))
    expect(response.status).toBe(200)
    expect(chain.sendToken).toHaveBeenCalledWith({ amount: 12_500_000n, mint: DEVNET_USDC_MINT, reference: REFERENCE, to: WALLET })
    expect((await read(response)).data).toMatchObject({ amount: '12500000', kind: 'real', signature: 'token-signature' })
  })

  it('sends the impostor token for "fake"', async () => {
    const chain = fakeChain()
    await post(makeApp(chain), '/demo/pay', pay('fake'))
    expect(chain.sendToken).toHaveBeenCalledWith({ amount: 10_000_000n, mint: IMPOSTOR, reference: REFERENCE, to: WALLET })
  })

  it('sends 80% of the amount in USDC for "short"', async () => {
    const chain = fakeChain()
    await post(makeApp(chain), '/demo/pay', pay('short', { amount: '10' }))
    expect(chain.sendToken).toHaveBeenCalledWith({ amount: 8_000_000n, mint: DEVNET_USDC_MINT, reference: REFERENCE, to: WALLET })
  })

  it('answers 503 for "fake" when no impostor mint is configured', async () => {
    const response = await post(makeApp(fakeChain(), null), '/demo/pay', pay('fake'))
    expect(response.status).toBe(503)
    expect((await read(response)).error.code).toBe('impostor_missing')
  })

  it('never pays the same reference twice', async () => {
    const chain = fakeChain({ referenceUsed: vi.fn(async () => true) })
    const response = await post(makeApp(chain), '/demo/pay', pay('real'))
    expect(response.status).toBe(409)
    expect((await read(response)).error.code).toBe('reference_used')
    expect(chain.sendToken).not.toHaveBeenCalled()
  })

  it('rate limits per wallet (12 per hour) and per IP (30 per hour)', async () => {
    const app = makeApp()
    const perWallet = []
    for (let i = 0; i < 13; i++) perWallet.push((await post(app, '/demo/pay', pay('real'), `9.9.9.${i}`)).status)
    expect(perWallet.slice(0, 12).every((status) => status === 200)).toBe(true)
    expect(perWallet[12]).toBe(429)

    const app2 = makeApp()
    const recipients = [WALLET, OTHER_WALLET, IMPOSTOR]
    const perIp = []
    for (let i = 0; i < 31; i++) perIp.push((await post(app2, '/demo/pay', pay('real', { recipient: recipients[i % 3] }))).status)
    expect(perIp.filter((status) => status === 200)).toHaveLength(30)
    expect(perIp[30]).toBe(429)
  })
})

describe('POST /demo/cosign', () => {
  it('signs the fixed receipt message and labels the signer', async () => {
    const chain = fakeChain()
    const hash = 'ab'.repeat(32)
    const response = await post(makeApp(chain), '/demo/cosign', { hash })
    const { data } = await read(response)
    expect(data).toEqual({ label: 'Demo counterparty', message: receiptMessage(hash), signature: 'message-signature', signer: PAYER })
    expect(new TextDecoder().decode(vi.mocked(chain.signMessage).mock.calls[0]![0])).toBe(receiptMessage(hash))
  })
})

describe('the payer secret never leaks', () => {
  it('is not in responses or logs when the secret is malformed', async () => {
    const secret = 'SuperSecretValueThatIsNotBase58!!0OIl'
    const logs: string[] = []
    for (const method of ['log', 'error', 'warn', 'info'] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => void logs.push(args.map(String).join(' ')))
    }
    const chain = createDemoChain({ getSecret: () => secret, rpcUrls: ['http://127.0.0.1:9'] })
    const app = makeApp({ ...chain, genesisHash: async () => DEVNET_GENESIS_HASH })
    const responses = [
      await post(app, '/demo/cosign', { hash: 'a'.repeat(64) }),
      await app.request('/demo/info'),
    ]
    const bodies = await Promise.all(responses.map((response) => response.text()))
    expect(responses[0]!.status).toBe(502)
    for (const text of [...bodies, ...logs]) expect(text).not.toContain(secret)
  })
})

describe('payer balance reporting', () => {
  const funded = () =>
    fakeChain({ balanceLamports: vi.fn(async () => 500_000_000n), tokenBalance: vi.fn(async () => 12_500_000n) })

  it('reports SOL and USDC in /health and /demo/info, and is not low when funded', async () => {
    const app = makeApp(funded())
    const health = (await read(await app.request('/health'))).data
    expect(health.payer).toEqual({ address: PAYER, low: false, sol: 0.5, usdc: 12.5 })
    const info = (await read(await app.request('/demo/info'))).data
    expect(info.balance).toEqual({ low: false, sol: 0.5, usdc: 12.5 })
  })

  it('flags low USDC or low SOL', async () => {
    const lowUsdc = makeApp(fakeChain({ balanceLamports: vi.fn(async () => 500_000_000n), tokenBalance: vi.fn(async () => 2_000_000n) }))
    expect((await read(await lowUsdc.request('/demo/info'))).data.balance.low).toBe(true)
    const lowSol = makeApp(fakeChain({ balanceLamports: vi.fn(async () => 50_000_000n), tokenBalance: vi.fn(async () => 9_000_000n) }))
    expect((await read(await lowSol.request('/demo/info'))).data.balance.low).toBe(true)
  })

  it('answers with nulls instead of failing when the RPC cannot be read', async () => {
    const app = makeApp(fakeChain({ balanceLamports: vi.fn(async () => Promise.reject(new Error('429'))) }))
    const health = await app.request('/health')
    expect(health.status).toBe(200)
    expect((await read(health)).data.payer).toMatchObject({ address: PAYER, low: null, sol: null })
    const info = (await read(await app.request('/demo/info'))).data
    expect(info.enabled).toBe(true)
    expect(info.balance.low).toBeNull()
  })

  it('serves many judges at once with one balance reading', async () => {
    const chain = funded()
    const app = makeApp(chain)
    const responses = await Promise.all(
      Array.from({ length: 25 }, (_, i) => app.request(i % 2 ? '/health' : '/demo/info', { headers: { 'x-real-ip': `10.0.0.${i}` } })),
    )
    expect(responses.every((response) => response.status === 200)).toBe(true)
    expect(chain.balanceLamports).toHaveBeenCalledTimes(1)
    expect(chain.tokenBalance).toHaveBeenCalledTimes(1)
  })
})
