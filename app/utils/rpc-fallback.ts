import {
  createDefaultRpcTransport,
  createSolanaRpcFromTransport,
  createSolanaRpcSubscriptions,
  type RpcTransport,
} from '@solana/kit'
import type { Client, SolanaCluster } from '@wallet-ui/react-native-kit'

/** Public devnet endpoint used when the primary one rate limits or is unreachable. */
export const FALLBACK_DEVNET_RPC_URL = 'https://devnet.rpcpool.com'

/**
 * A transport that sends each request to the first endpoint and, only when that request fails at the
 * HTTP or network level (a 429, a 5xx, a timeout), repeats it on the next one. JSON-RPC errors such as
 * a failed simulation come back as a normal response and are never retried, so a transaction that the
 * cluster rejected is not sent again. Resending a signed transaction after a network failure is safe:
 * it keeps the same signature and the cluster processes it once.
 */
export function createFallbackTransport(
  urls: readonly string[],
  create: (url: string) => RpcTransport = defaultTransport,
): RpcTransport {
  const unique = [...new Set(urls.map((url) => url.trim()).filter(Boolean))]
  if (unique.length === 0) throw new Error('at least one RPC URL is required')
  const transports = unique.map(create)
  return (async (config) => {
    let lastError: unknown
    for (const transport of transports) {
      try {
        return await transport(config)
      } catch (error) {
        if (config.signal?.aborted) throw error
        lastError = error
      }
    }
    throw lastError
  }) as RpcTransport
}

/**
 * The wallet UI's default client, with reads and sends falling back to a second public devnet endpoint.
 * Subscriptions stay on the primary endpoint: the app confirms by polling, not by subscribing.
 */
export function createFallbackClient(
  cluster: SolanaCluster,
  fallbackUrls: readonly string[] = [FALLBACK_DEVNET_RPC_URL],
): Client {
  const rpc = createSolanaRpcFromTransport(createFallbackTransport([cluster.url, ...fallbackUrls]))
  const rpcSubscriptions = createSolanaRpcSubscriptions(cluster.urlWs ?? cluster.url.replace(/^http/, 'ws'))
  return { rpc, rpcSubscriptions }
}

function defaultTransport(url: string): RpcTransport {
  return createDefaultRpcTransport({ url })
}
