import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token'
import { address, createSolanaRpc, isAddress, type Address } from '@solana/kit'
import type { Hono } from 'hono'
import { z } from 'zod'
import type { TtlCache } from './cache.js'
import { ApiError } from './coingecko.js'
import { RateLimiter } from './demo/rate-limit.js'
import { clientIp } from './demo/routes.js'

/** Seeker Genesis Tokens exist only on mainnet. This endpoint is the one read-only mainnet check in Testigo. */
export const DEFAULT_MAINNET_RPC_URL = 'https://api.mainnet-beta.solana.com'

const SGT_TTL_MS = 10 * 60_000
const SGT_TIMEOUT_MS = 5_000
const SGT_PER_IP = { limit: 60, windowMs: 60_000 }

/** True when the wallet holds at least one Seeker Genesis Token. Rejects when the RPC does not answer. */
export type SgtCheck = (wallet: Address, signal: AbortSignal) => Promise<boolean>

type SgtRpc = Parameters<typeof getSeekerGenesisTokens>[0]

export function createSgtCheck(rpc: SgtRpc = createSolanaRpc(DEFAULT_MAINNET_RPC_URL)): SgtCheck {
  return async (wallet, abortSignal) => (await getSeekerGenesisTokens(rpc, wallet, { abortSignal })).length > 0
}

const walletSchema = z
  .string()
  .max(44)
  .refine((value) => isAddress(value), 'address must be a Solana address')

export interface SgtDeps {
  check?: SgtCheck
  cache: TtlCache
  limiter?: RateLimiter
  timeoutMs?: number
}

/**
 * GET /sgt/:address: does this public address hold a Seeker Genesis Token? Information only: it does
 * not prove who is asking, so nothing may be granted on the strength of it.
 */
export function registerSgtRoute(app: Hono, deps: SgtDeps) {
  const limiter = deps.limiter ?? new RateLimiter()
  app.get('/sgt/:address', async (c) => {
    const parsed = walletSchema.safeParse(c.req.param('address'))
    if (!parsed.success) throw new ApiError(400, 'invalid_address', 'address must be a Solana address')
    if (!deps.check) throw new ApiError(503, 'sgt_disabled', 'The Seeker Genesis Token check is not configured')
    if (!limiter.hit(clientIp(c), SGT_PER_IP.limit, SGT_PER_IP.windowMs)) {
      throw new ApiError(429, 'rate_limited', 'Too many requests, try again later')
    }
    const wallet = address(parsed.data)
    const check = deps.check
    // A failed or slow check is an error, never "no token", and failures are not cached.
    const result = await deps.cache
      .getOrLoad(`sgt:${wallet}`, SGT_TTL_MS, () => bounded(check, wallet, deps.timeoutMs ?? SGT_TIMEOUT_MS))
      .catch(() => {
        throw new ApiError(503, 'sgt_unavailable', 'Could not check Solana mainnet')
      })
    c.header('Cache-Control', 'public, s-maxage=600')
    return c.json({
      cached: result.cached,
      data: { address: wallet, cluster: 'mainnet', holdsSgt: result.value },
      fetchedAt: new Date(result.storedAt).toISOString(),
      source: 'Solana mainnet',
    })
  })
}

async function bounded(check: SgtCheck, wallet: Address, ms: number): Promise<boolean> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('timeout'))
      controller.abort()
    }, ms)
  })
  try {
    return await Promise.race([check(wallet, controller.signal), timeout])
  } finally {
    clearTimeout(timer)
  }
}
