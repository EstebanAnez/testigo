import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaDevnet, SolanaCluster } from '@wallet-ui/react-native-kit'

// Public, non-secret settings. EXPO_PUBLIC_* values are inlined into the bundle at build time,
// so they can be overridden per environment (see app/.env.example) without code changes.
const DEFAULT_RPC_URL = 'https://api.devnet.solana.com'
// Production proxy on Vercel. Development builds override this with EXPO_PUBLIC_PROXY_URL
// (http://10.0.2.2:8787 reaches the proxy running on this PC from the Android emulator).
const DEFAULT_PROXY_URL = 'https://testigo-proxy.vercel.app'

export class AppConfig {
  // The wallet shows this name and the URI's host in its consent sheet. Seeker Connect requires https.
  static identity: DappIdentity = { name: 'Testigo', uri: 'https://github.com/EstebanAnez/testigo' }
  static rpcUrl: string = process.env.EXPO_PUBLIC_SOLANA_RPC_URL || DEFAULT_RPC_URL
  static proxyUrl: string = (process.env.EXPO_PUBLIC_PROXY_URL || DEFAULT_PROXY_URL).replace(/\/+$/, '')
  // Testigo runs on devnet only until mainnet support is deliberately added.
  static networks: SolanaCluster[] = [createSolanaDevnet({ url: AppConfig.rpcUrl })]
}
