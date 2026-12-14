import { isAddress } from '@solana/kit'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import { ApiError } from '../coingecko.js'
import { ChainError, type DemoChain } from './chain.js'
import {
  DEMO_FUND_LAMPORTS,
  DEVNET_GENESIS_HASH,
  DEVNET_USDC_MINT,
  FUNDED_THRESHOLD_LAMPORTS,
  LIMITS,
  LOW_PAYER_LAMPORTS,
  LOW_PAYER_USDC,
  MAX_DEMO_TOKENS,
  PAYER_STATUS_TTL_MS,
  receiptMessage,
  SHORT_DENOMINATOR,
  SHORT_NUMERATOR,
} from './config.js'
import { RateLimiter } from './rate-limit.js'

export interface DemoDeps {
  /** Undefined when DEMO_PAYER_SECRET is not set: every demo action then answers 503 demo_disabled. */
  chain?: DemoChain
  usdcMint?: string
  impostorMint?: string
  limiter?: RateLimiter
  now?: () => number
}

const addressSchema = z.string().trim().refine((value) => isAddress(value), 'must be a Solana address')
/** Plain decimal, at most 6 decimals, more than 0 and at most MAX_DEMO_TOKENS. */
const amountSchema = z
  .string()
  .trim()
  .regex(/^\d{1,6}(\.\d{1,6})?$/, 'must be a decimal amount with at most 6 decimals')
  .refine((value) => Number(value) > 0, 'must be more than 0')
  .refine((value) => Number(value) <= MAX_DEMO_TOKENS, `must be at most ${MAX_DEMO_TOKENS}`)

const fundBody = z.object({ wallet: addressSchema }).strict()
const payBody = z
  .object({ amount: amountSchema, kind: z.enum(['real', 'fake', 'short']), recipient: addressSchema, reference: addressSchema })
  .strict()
const cosignBody = z.object({ hash: z.string().regex(/^[0-9a-f]{64}$/, 'must be a lowercase hex SHA-256') }).strict()

const GENESIS_TTL_MS = 10 * 60 * 1000

/** The payer's devnet balances; `null` fields mean the RPC could not be read just now. */
export interface PayerStatus {
  low: boolean | null
  payer: string | null
  sol: number | null
  usdc: number | null
}

export function toBaseUnits(amount: string, decimals: number): bigint {
  const [whole, fraction = ''] = amount.split('.')
  if (fraction.length > decimals) throw new ApiError(400, 'invalid_body', `amount: at most ${decimals} decimals`)
  return BigInt(whole!) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0') || '0')
}

/** Vercel sets x-real-ip and x-forwarded-for; locally there is neither. */
export function clientIp(c: Context): string {
  return c.req.header('x-real-ip')?.trim() || c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
}

export function registerDemoRoutes(app: Hono, deps: DemoDeps) {
  const limiter = deps.limiter ?? new RateLimiter(deps.now)
  const now = deps.now ?? Date.now
  const usdcMint = deps.usdcMint || DEVNET_USDC_MINT
  const impostorMint = deps.impostorMint || undefined
  const fundedWallets = new Set<string>()
  let devnetCheckedAt = -Infinity
  let payerStatusCache: { at: number; value: Promise<PayerStatus> } | undefined

  async function readPayerStatus(chain: DemoChain): Promise<PayerStatus> {
    const payer = await chain.payerAddress().catch(() => null)
    if (!payer) return { low: null, payer: null, sol: null, usdc: null }
    const [lamports, usdcUnits, decimals] = await Promise.all([
      chain.balanceLamports(payer).catch(() => null),
      chain.tokenBalance(payer, usdcMint).catch(() => null),
      chain.mintDecimals(usdcMint).catch(() => null),
    ])
    const sol = lamports === null ? null : Number(lamports) / 1e9
    const usdc = usdcUnits === null || decimals === null ? null : Number(usdcUnits) / 10 ** decimals
    const low =
      lamports === null || usdc === null ? null : lamports < LOW_PAYER_LAMPORTS || usdc < LOW_PAYER_USDC
    return { low, payer, sol, usdc }
  }

  /** Cached for PAYER_STATUS_TTL_MS and shared by concurrent callers; a failed reading is not kept. */
  function payerStatus(): Promise<PayerStatus> {
    if (!deps.chain) return Promise.resolve({ low: null, payer: null, sol: null, usdc: null })
    if (payerStatusCache && now() - payerStatusCache.at < PAYER_STATUS_TTL_MS) return payerStatusCache.value
    const value = readPayerStatus(deps.chain)
    const entry = { at: now(), value }
    payerStatusCache = entry
    void value.then((status) => {
      if ((status.sol === null || status.usdc === null) && payerStatusCache === entry) payerStatusCache = undefined
    })
    return value
  }

  function chainOrThrow(): DemoChain {
    if (!deps.chain) throw new ApiError(503, 'demo_disabled', 'Judge mode is not configured on this proxy')
    return deps.chain
  }

  async function body<T extends z.ZodType>(schema: T, c: Context): Promise<z.infer<T>> {
    const raw: unknown = await c.req.json().catch(() => undefined)
    const result = schema.safeParse(raw)
    if (!result.success) {
      const message = result.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join('; ')
      throw new ApiError(400, 'invalid_body', message)
    }
    return result.data
  }

  function limit(key: string, rule: { limit: number; windowMs: number }) {
    if (!limiter.hit(key, rule.limit, rule.windowMs)) throw new ApiError(429, 'rate_limited', 'Too many requests, try again later')
  }

  async function assertDevnet(chain: DemoChain) {
    if (now() - devnetCheckedAt < GENESIS_TTL_MS) return
    const genesis = await chain.genesisHash().catch(() => {
      throw new ApiError(502, 'rpc_unreachable', 'Could not reach the Solana RPC')
    })
    if (genesis !== DEVNET_GENESIS_HASH) throw new ApiError(503, 'not_devnet', 'Refusing: the RPC is not Solana devnet')
    devnetCheckedAt = now()
  }

  function chainFailure(error: unknown): never {
    if (error instanceof ApiError) throw error
    if (error instanceof ChainError && error.message === 'payer_empty') {
      throw new ApiError(503, 'payer_empty', 'The demo payer is out of devnet funds')
    }
    throw new ApiError(502, 'chain_error', 'The devnet transaction could not be sent')
  }

  function noStore(c: Context) {
    c.header('Cache-Control', 'no-store')
  }

  app.get('/demo/info', async (c) => {
    noStore(c)
    const status = await payerStatus()
    const payer = status.payer
    return c.json({
      data: {
        balance: { low: status.low, sol: status.sol, usdc: status.usdc },
        cluster: 'devnet',
        enabled: Boolean(payer),
        impostorMint: impostorMint ?? null,
        limits: { fundSol: Number(DEMO_FUND_LAMPORTS) / 1e9, maxTokens: MAX_DEMO_TOKENS },
        payer,
        usdcMint,
      },
    })
  })

  app.post('/demo/fund', async (c) => {
    noStore(c)
    const chain = chainOrThrow()
    const { wallet } = await body(fundBody, c)
    limit(`fund-ip:${clientIp(c)}`, LIMITS.fundPerIp)
    if (fundedWallets.has(wallet)) throw new ApiError(409, 'already_funded', 'This wallet was already funded')
    await assertDevnet(chain)
    try {
      const balance = await chain.balanceLamports(wallet)
      if (balance >= FUNDED_THRESHOLD_LAMPORTS) throw new ApiError(409, 'already_has_sol', 'This wallet already has devnet SOL')
      fundedWallets.add(wallet)
      const signature = await chain.sendSol(wallet, DEMO_FUND_LAMPORTS).catch((error: unknown) => {
        fundedWallets.delete(wallet)
        throw error
      })
      return c.json({ data: { lamports: Number(DEMO_FUND_LAMPORTS), signature, wallet } })
    } catch (error) {
      chainFailure(error)
    }
  })

  app.post('/demo/pay', async (c) => {
    noStore(c)
    const chain = chainOrThrow()
    const request = await body(payBody, c)
    limit(`pay-ip:${clientIp(c)}`, LIMITS.payPerIp)
    limit(`pay-wallet:${request.recipient}`, LIMITS.payPerWallet)
    const mint = request.kind === 'fake' ? impostorMint : usdcMint
    if (!mint) throw new ApiError(503, 'impostor_missing', 'The demo impostor token is not configured')
    await assertDevnet(chain)
    try {
      if (await chain.referenceUsed(request.reference)) {
        throw new ApiError(409, 'reference_used', 'This payment request was already paid')
      }
      const decimals = await chain.mintDecimals(mint)
      const full = toBaseUnits(request.amount, decimals)
      const amount = request.kind === 'short' ? (full * SHORT_NUMERATOR) / SHORT_DENOMINATOR : full
      const signature = await chain.sendToken({ amount, mint, reference: request.reference, to: request.recipient })
      return c.json({ data: { amount: amount.toString(), decimals, kind: request.kind, mint, reference: request.reference, signature } })
    } catch (error) {
      chainFailure(error)
    }
  })

  app.post('/demo/cosign', async (c) => {
    noStore(c)
    const chain = chainOrThrow()
    const { hash } = await body(cosignBody, c)
    limit(`cosign-ip:${clientIp(c)}`, LIMITS.cosignPerIp)
    const message = receiptMessage(hash)
    try {
      const [signature, signer] = await Promise.all([
        chain.signMessage(new TextEncoder().encode(message)),
        chain.payerAddress(),
      ])
      return c.json({ data: { label: 'Demo counterparty', message, signature, signer } })
    } catch (error) {
      chainFailure(error)
    }
  })

  return { payerStatus }
}
