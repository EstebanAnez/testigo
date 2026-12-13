import { ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { appStyles } from '@/constants/app-styles'
import { DevCoinGeckoPanel } from '@/features/dev/dev-coingecko-panel'
import { DevWalletPanel } from '@/features/dev/dev-wallet-panel'
import { NetworkFeatureIndex } from '@/features/network/network-feature-index'

// Temporary Milestone 0 dev screen. Reachable only from the hidden gesture on the home title.
export default function DevScreen() {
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
