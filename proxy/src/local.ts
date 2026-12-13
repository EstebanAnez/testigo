import { existsSync } from 'node:fs'
import { serve } from '@hono/node-server'

// Local development only. Load proxy/.env (Node 24 built-in, no dotenv) before the app reads it.
if (existsSync('.env')) process.loadEnvFile('.env')

const { default: app } = await import('./index.js')
const port = Number(process.env.PORT ?? 8787)

// Bound to loopback: the Android emulator reaches this PC's 127.0.0.1 through 10.0.2.2,
// so nothing needs to listen on the LAN.
serve({ fetch: app.fetch, hostname: '127.0.0.1', port }, (info) => {
  console.log(`testigo-proxy on http://127.0.0.1:${info.port} (emulator: http://10.0.2.2:${info.port})`)
  console.log(`CoinGecko key configured: ${Boolean(process.env.COINGECKO_API_KEY?.trim())}`)
})
