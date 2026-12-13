import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaDevnet, SolanaCluster } from '@wallet-ui/react-native-kit'
import { resolveProxyUrl } from '@/utils/proxy-url'

// Public, non-secret settings. EXPO_PUBLIC_* values are inlined into the bundle at build time,
// so they can be overridden per environment (see app/.env.example) without code changes.
const DEFAULT_RPC_URL = 'https://api.devnet.solana.com'

export class AppConfig {
  // The wallet shows this name and the URI's host in its consent sheet. Seeker Connect requires https.
  static identity: DappIdentity = { name: 'Testigo', uri: 'https://github.com/EstebanAnez/testigo' }
  static rpcUrl: string = process.env.EXPO_PUBLIC_SOLANA_RPC_URL || DEFAULT_RPC_URL
  static proxyUrl: string = resolveProxyUrl(process.env.EXPO_PUBLIC_PROXY_URL, __DEV__)
  // Testigo runs on devnet only until mainnet support is deliberately added.
  static networks: SolanaCluster[] = [createSolanaDevnet({ url: AppConfig.rpcUrl })]
}
