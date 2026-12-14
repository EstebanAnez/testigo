import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PropsWithChildren } from 'react'
import { NetworkProvider } from '@/features/network/network-provider'
import { SeekerWalletProvider } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'
import { DEFAULT_FIAT } from '@/features/market/currencies'
import { prefetchMarket } from '@/features/market/use-market'

const queryClient = new QueryClient()
// A fresh install opens on Today in the default currency: start those requests before the first render.
prefetchMarket(queryClient, DEFAULT_FIAT)
export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <NetworkProvider
        networks={AppConfig.networks}
        render={({ selectedNetwork }) => (
          <SeekerWalletProvider cluster={selectedNetwork} identity={AppConfig.identity}>
            {children}
          </SeekerWalletProvider>
        )}
      />
    </QueryClientProvider>
  )
}
