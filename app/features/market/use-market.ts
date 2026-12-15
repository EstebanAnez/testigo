import { useQuery, type QueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { summarizeCoin, type CoinMarket } from '@/features/market/market-summary'
import { isGlobalPriceOnly, type MarketFiat } from '@/features/market/currencies'
import { proxyApi, ProxyError } from '@/utils/proxy-client'

const REFRESH_MS = 60_000

/**
 * Starts the Today requests while fonts and the splash animation are still loading, so the first
 * render finds them in flight or done. Same keys and functions as useMarket.
 */
export function prefetchMarket(client: QueryClient, fiat: MarketFiat) {
  const vs = fiat.toLowerCase()
  void client.prefetchQuery({ queryFn: () => proxyApi.rate(vs), queryKey: ['rate', vs] })
  void client.prefetchQuery({ queryFn: () => proxyApi.tickers('tether', vs), queryKey: ['tickers', 'tether', vs] })
  void client.prefetchQuery({ queryFn: () => proxyApi.tickers('usd-coin', vs), queryKey: ['tickers', 'usd-coin', vs] })
}

export type MarketProblem = { kind: 'offline' } | { kind: 'error'; code: string } | { kind: 'empty' }

/**
 * proxyGet turns every HTTP answer into a ProxyError, so any other failure means the request
 * never reached the proxy (no network, DNS, refused, timed out): show it as "offline".
 * React Native's fetch does not reliably reject with a TypeError, so the type is not checked.
 */
export function classifyError(error: unknown): MarketProblem {
  if (error instanceof ProxyError) {
    // Only the proxy's own JSON 404 means "no price"; any other 404 (wrong URL, no deployment) is an error.
    if (error.status === 404 && error.code === 'not_found') return { kind: 'empty' }
    return { code: error.code, kind: 'error' }
  }
  return { kind: 'offline' }
}

export interface MarketState {
  usdt: CoinMarket
  usdc: CoinMarket
  /** True while the first load for this currency is in progress. */
  loading: boolean
  /** Set when there is nothing to show; with `hasData` it means a refresh failed. */
  problem: MarketProblem | null
  hasData: boolean
  /** True while this coin has no price yet but one of its requests is still running. */
  pending: { usdt: boolean; usdc: boolean }
  updatedAt: number
  refetch: () => void
}

export function useMarket(fiat: MarketFiat): MarketState {
  const vs = fiat.toLowerCase()
  const options = { refetchInterval: REFRESH_MS, retry: 1, staleTime: 30_000 }
  const rate = useQuery({ queryFn: () => proxyApi.rate(vs), queryKey: ['rate', vs], ...options })
  const usdtTickers = useQuery({
    queryFn: () => proxyApi.tickers('tether', vs),
    queryKey: ['tickers', 'tether', vs],
    ...options,
  })
  const usdcTickers = useQuery({
    queryFn: () => proxyApi.tickers('usd-coin', vs),
    queryKey: ['tickers', 'usd-coin', vs],
    ...options,
  })

  return useMemo(() => {
    const usdt = summarizeCoin('tether', rate.data?.data, usdtTickers.data?.data)
    const usdc = summarizeCoin('usd-coin', rate.data?.data, usdcTickers.data?.data)
    const hasData = Boolean(usdt.band || usdc.band)
    const firstError = rate.error ?? usdtTickers.error ?? usdcTickers.error
    let problem: MarketProblem | null = firstError ? classifyError(firstError) : null
    // Tickers failing alone still leaves a usable anchor; only report when the anchor is gone too.
    if (!rate.error && hasData) problem = null
    if (!problem && !hasData && rate.isSuccess && usdtTickers.isFetched && usdcTickers.isFetched)
      problem = { kind: 'empty' }
    return {
      hasData,
      loading: !hasData && (rate.isPending || usdtTickers.isPending || usdcTickers.isPending) && !problem,
      pending: {
        usdc: !usdc.band && (rate.isPending || usdcTickers.isPending),
        usdt: !usdt.band && (rate.isPending || usdtTickers.isPending),
      },
      problem,
      refetch: () => {
        void rate.refetch()
        void usdtTickers.refetch()
        void usdcTickers.refetch()
      },
      updatedAt: Math.max(rate.dataUpdatedAt, usdtTickers.dataUpdatedAt, usdcTickers.dataUpdatedAt),
      usdc,
      usdt,
    }
  }, [rate, usdtTickers, usdcTickers])
}

export function useHistory(fiat: MarketFiat) {
  const vs = fiat.toLowerCase()
  return useQuery({
    enabled: !isGlobalPriceOnly(fiat),
    queryFn: () => proxyApi.history(vs, 30),
    queryKey: ['history', vs, 30],
    retry: 1,
    staleTime: 10 * 60_000,
  })
}
