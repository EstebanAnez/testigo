import { Redirect } from 'expo-router'
import { ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { appStyles } from '@/constants/app-styles'
import { DevCoinGeckoPanel } from '@/features/dev/dev-coingecko-panel'
import { DevWalletPanel } from '@/features/dev/dev-wallet-panel'
import { NetworkFeatureIndex } from '@/features/network/network-feature-index'

// Milestone 0 dev screen. Debug builds only: reachable from a long press on the home title.
export default function DevScreen() {
  if (!__DEV__) return <Redirect href="/" />
  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[appStyles.screen, { paddingVertical: 12 }]}>
        <DevWalletPanel />
        <DevCoinGeckoPanel />
        <NetworkFeatureIndex />
      </ScrollView>
    </SafeAreaView>
  )
}
