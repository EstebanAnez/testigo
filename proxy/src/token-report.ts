import { ApiError, type CoinGeckoClient } from './coingecko.js'

/**
 * Impostor report data: CoinGecko's verified data for the expected token, CoinGecko onchain data (or
 * "not tracked") for the mint actually received, and a real mainnet lookalike as a labeled sample.
 */

export const REPORT_TTL_MS = 10 * 60 * 1000

/** Expected tokens: CoinGecko coin id and the canonical Solana mainnet mint. */
export const EXPECTED_TOKENS = {
  tether: { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB' },
  'usd-coin': { mint: 'EPjFWdd5AufqSSqeM2qJxS6vFhB5c5zHnySn8uS1N3VA' },
} as const
export type ExpectedTokenId = keyof typeof EXPECTED_TOKENS

/**
 * A real Solana mainnet token named "Tether USD" (symbol USDT) that is not Tether. Found with CoinGecko
 * onchain search on 2026-12-13; shown only as a clearly labeled sample of what an impostor looks like.
 */
export const LOOKALIKE_SAMPLE_MINT = 'HBiHPHC6JFCE3cfCrERiFnJUVTzGErhZm9RmsTtzDJUb'

export interface ExpectedTokenReport {
  coinId: string
  name: string
  symbol: string
  imageUrl: string | null
  mainnetMint: string
  priceUsd: number | null
  marketCapUsd: number | null
  volume24hUsd: number | null
  marketCapRank: number | null
  holders: number | null
  verified: boolean
}

export interface OnchainTokenReport {
  mint: string
  tracked: true
  name: string
  symbol: string
  coingeckoCoinId: string | null
  verified: boolean
  gtScore: number | null
  holders: number | null
  top10Percent: number | null
  priceUsd: number | null
  firstPoolCreatedAt: string | null
}

export type ReceivedTokenReport = OnchainTokenReport | { mint: string; tracked: false }

interface CoinDetail {
  id?: string
  name?: string
  symbol?: string
  image?: { small?: string }
  platforms?: Record<string, string | undefined>
  market_cap_rank?: number | null
  market_data?: {
    current_price?: { usd?: number }
    market_cap?: { usd?: number }
    total_volume?: { usd?: number }
  }
}

interface OnchainInfo {
  data?: {
    attributes?: {
      name?: string
      symbol?: string
      coingecko_coin_id?: string | null
      gt_verified?: boolean
      gt_score?: number | null
      holders?: { count?: number | null; distribution_percentage?: { top_10?: string | null } | null } | null
    }
  }
}

interface OnchainToken {
  data?: { attributes?: { price_usd?: string | null } }
  included?: { attributes?: { pool_created_at?: string | null } }[]
}

function num(value: unknown): number | null {
  const parsed = typeof value === 'string' ? Number(value) : value
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null
}

export async function loadExpectedToken(client: CoinGeckoClient, coinId: ExpectedTokenId): Promise<ExpectedTokenReport> {
  const mint = EXPECTED_TOKENS[coinId].mint
  const [coin, info] = await Promise.all([
    client.get<CoinDetail>(`/coins/${coinId}`, {
      community_data: false,
      developer_data: false,
      localization: false,
      sparkline: false,
      tickers: false,
    }),
    client.get<OnchainInfo>(`/onchain/networks/solana/tokens/${mint}/info`).catch(() => null),
  ])
  const attributes = info?.data?.attributes
  return {
    coinId,
    holders: num(attributes?.holders?.count),
    imageUrl: coin.image?.small ?? null,
    mainnetMint: coin.platforms?.solana || mint,
    marketCapRank: num(coin.market_cap_rank),
    marketCapUsd: num(coin.market_data?.market_cap?.usd),
    name: coin.name ?? coinId,
    priceUsd: num(coin.market_data?.current_price?.usd),
    symbol: (coin.symbol ?? '').toUpperCase(),
    verified: attributes?.gt_verified === true && attributes.coingecko_coin_id === coinId,
    volume24hUsd: num(coin.market_data?.total_volume?.usd),
  }
}

/** Solana mainnet onchain data for a mint; `tracked: false` when CoinGecko has never seen it (404). */
export async function loadOnchainToken(client: CoinGeckoClient, mint: string): Promise<ReceivedTokenReport> {
  let info: OnchainInfo
  try {
    info = await client.get<OnchainInfo>(`/onchain/networks/solana/tokens/${mint}/info`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { mint, tracked: false }
    throw error
  }
  const token = await client
    .get<OnchainToken>(`/onchain/networks/solana/tokens/${mint}`, { include: 'top_pools' })
    .catch(() => null)
  const attributes = info.data?.attributes ?? {}
  const created = (token?.included ?? [])
    .map((pool) => pool.attributes?.pool_created_at)
    .filter((value): value is string => typeof value === 'string')
    .sort()
  return {
    coingeckoCoinId: attributes.coingecko_coin_id ?? null,
    firstPoolCreatedAt: created[0] ?? null,
    gtScore: num(attributes.gt_score),
    holders: num(attributes.holders?.count),
    mint,
    name: attributes.name ?? '',
    priceUsd: num(token?.data?.attributes?.price_usd),
    symbol: attributes.symbol ?? '',
    top10Percent: num(attributes.holders?.distribution_percentage?.top_10),
    tracked: true,
    verified: attributes.gt_verified === true,
  }
}
