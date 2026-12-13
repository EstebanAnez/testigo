/**
 * Which mint counts as "real dollars" on each cluster. Only the mint address decides: a token with the
 * same name or symbol from another mint is an impostor.
 */
export type WitnessAsset = 'USDT' | 'USDC'
export type ClusterId = 'devnet' | 'mainnet'

export interface RealToken {
  mint: string
  decimals: number
  /** What the token is, in plain words, for the UI. */
  name: string
  symbol: string
}

export interface ClusterTokens {
  cluster: ClusterId
  /** True on devnet: amounts are worthless test tokens and the UI says so. */
  isTest: boolean
  real: Record<WitnessAsset, RealToken>
}

/** Circle's devnet USDC (developers.circle.com, Solana Devnet). Classic SPL Token program. */
export const DEVNET_USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'

const devnetUsdc: RealToken = { decimals: 6, mint: DEVNET_USDC_MINT, name: 'Circle devnet USDC', symbol: 'USDC' }

export const CLUSTER_TOKENS: Record<ClusterId, ClusterTokens> = {
  // Devnet has no real USDT, so on devnet "real dollars" means Circle's devnet USDC for either asset.
  devnet: { cluster: 'devnet', isTest: true, real: { USDC: devnetUsdc, USDT: devnetUsdc } },
  mainnet: {
    cluster: 'mainnet',
    isTest: false,
    real: {
      USDC: { decimals: 6, mint: 'EPjFWdd5AufqSSqeM2qJxS6vFhB5c5zHnySn8uS1N3VA', name: 'USD Coin', symbol: 'USDC' },
      USDT: { decimals: 6, mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', name: 'Tether USD', symbol: 'USDT' },
    },
  },
}

/** Testigo runs on devnet until mainnet support is deliberately switched on. */
export const ACTIVE_CLUSTER: ClusterTokens = CLUSTER_TOKENS.devnet

/** CoinGecko coin id of the asset the user expects, for the impostor report. */
export function coinIdFor(asset: WitnessAsset): 'tether' | 'usd-coin' {
  return asset === 'USDT' ? 'tether' : 'usd-coin'
}

export function explorerCluster(cluster: ClusterId): string {
  return cluster === 'devnet' ? '?cluster=devnet' : ''
}
