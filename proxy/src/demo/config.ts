/** Judge mode (devnet only). Public addresses and limits; the payer secret lives only in DEMO_PAYER_SECRET. */

/** Devnet's genesis hash. Every demo endpoint refuses to act on any other cluster. */
export const DEVNET_GENESIS_HASH = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export const DEFAULT_DEVNET_RPC_URL = 'https://api.devnet.solana.com'

/** Circle's devnet USDC (classic SPL Token program), from developers.circle.com. */
export const DEVNET_USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'

/**
 * The worthless "Tether USD" impostor (Token-2022), created by scripts/create-impostor-mint.ts.
 * DEMO_IMPOSTOR_MINT overrides it.
 */
export const DEVNET_IMPOSTOR_MINT = 'H3Jtr6FCnQCrMKqAKJTSK4YWTSLk757i2Co42LSEZyec'

/** Caps: no request can move more than this. */
export const MAX_DEMO_TOKENS = 50
export const DEMO_FUND_LAMPORTS = 20_000_000n // 0.02 SOL
/** A wallet holding at least this much SOL does not need funding. */
export const FUNDED_THRESHOLD_LAMPORTS = 10_000_000n // 0.01 SOL
/** The short payment sends this share of the requested amount. */
export const SHORT_NUMERATOR = 8n
export const SHORT_DENOMINATOR = 10n

const HOUR = 60 * 60 * 1000
/** Per instance, in memory (see docs/DECISIONS.md, "Judge mode guards"). */
export const LIMITS = {
  cosignPerIp: { limit: 30, windowMs: HOUR },
  fundPerIp: { limit: 3, windowMs: HOUR },
  payPerIp: { limit: 30, windowMs: HOUR },
  payPerWallet: { limit: 12, windowMs: HOUR },
} as const

/** Both parties sign exactly this text, so the counterparty endpoint can only ever sign a receipt hash. */
export function receiptMessage(hashHex: string): string {
  return `Testigo receipt v1\nsha256:${hashHex}`
}

/** Below either balance the payer is reported low in /health and /demo/info, and the app says so. */
export const LOW_PAYER_LAMPORTS = 60_000_000n // 0.06 SOL: three judge fundings plus fees
export const LOW_PAYER_USDC = 3 // whole tokens: about one honest and one short payment
/** How long a balance reading is reused, so many judges at once cost one RPC round. */
export const PAYER_STATUS_TTL_MS = 30_000
