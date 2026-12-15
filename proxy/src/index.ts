import type { Hono } from 'hono'
import { createApp } from './create-app.js'
import { createDemoChain } from './demo/chain.js'
import { DEFAULT_DEVNET_RPC_URL, DEVNET_IMPOSTOR_MINT } from './demo/config.js'
import { FALLBACK_DEVNET_RPC_URL } from './demo/rpc-fallback.js'
import { createSgtCheck } from './sgt.js'

const demoSecret = () => process.env.DEMO_PAYER_SECRET?.trim() || undefined

// Vercel's Hono integration serves the default export of src/index.ts with zero configuration.
// It only accepts an entry file that imports 'hono' itself, hence the explicit type.
const app: Hono = createApp({
  demo: {
    // Judge mode is on only where DEMO_PAYER_SECRET is set; the secret is read lazily and never logged.
    chain: demoSecret()
      ? createDemoChain({
          getSecret: demoSecret,
          rpcUrls: [process.env.SOLANA_RPC_URL?.trim() || DEFAULT_DEVNET_RPC_URL, FALLBACK_DEVNET_RPC_URL],
        })
      : undefined,
    impostorMint: process.env.DEMO_IMPOSTOR_MINT?.trim() || DEVNET_IMPOSTOR_MINT,
  },
  getApiKey: () => process.env.COINGECKO_API_KEY?.trim() || undefined,
  sgt: { check: createSgtCheck() },
})

export default app
