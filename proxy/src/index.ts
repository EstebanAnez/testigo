import { createApp } from './app.js'

// Vercel's Hono integration serves the default export of src/index.ts with zero configuration.
const app = createApp({ getApiKey: () => process.env.COINGECKO_API_KEY?.trim() || undefined })

export default app
