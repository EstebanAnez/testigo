# Testigo

Testigo ("witness") is a native Android app for the Solana Seeker that acts as a witness for person to person dollar deals in Latin America.

> Status: early hackathon build on **devnet**. This README only lists what works today; everything else is under [Not built yet](#not-built-yet).

## What is Testigo

In Argentina and Bolivia people buy and sell USDT and USDC with strangers on WhatsApp or face to face. They get hurt by bad rates, fake "USDT" tokens (same name and logo, different mint) and short payments. Testigo will tell you whether a rate is fair, watch the chain while you get paid, and catch fake tokens, using CoinGecko market data and Solana Mobile's wallet stack.

## Judge in 60 seconds

Not ready yet. The installable APK and a step by step judge path will be added here once the first screens are built (see [Not built yet](#not-built-yet)).

## How CoinGecko API is used

A small proxy in [`proxy/`](proxy) keeps the CoinGecko API key off the phone. It calls the CoinGecko paid API and returns one consistent shape (`{ data, source: "CoinGecko API", fetchedAt, cached }`):

| Proxy endpoint | CoinGecko endpoint | Used for |
| --- | --- | --- |
| `GET /rate?vs=ars` | `/simple/price` (tether, usd-coin) | USDT and USDC price in local currency |
| `GET /history?vs=ars&days=30` | `/coins/tether/market_chart` | 30 day USDT price history |
| `GET /tickers?coin=tether&vs=ars` | `/coins/{id}/tickers` | Local exchange tickers: stale and anomalous ones removed, plus median, p25, p75, min, max |
| (validation) | `/simple/supported_vs_currencies` | Rejects currencies CoinGecko does not support (cached daily) |

Responses are cached for 60 seconds in memory and at the CDN.

## How Solana Mobile is used

- Scaffolded with `npx solana-mobile@latest create` from the official `expo-kit-minimal` template.
- Wallet connection goes through **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`), which uses the Seeker's built-in wallet and falls back to any Mobile Wallet Adapter wallet (for example Solana Mobile's Fake Wallet on an emulator).
- Transactions are built with `@solana/kit`.

## Setup

Requirements: Node 24, Android Studio (SDK, emulator), JDK 17 or newer, an Android emulator or device with a Mobile Wallet Adapter wallet.

```bash
# Proxy
cd proxy
npm install
cp .env.example .env      # then put your CoinGecko API key in proxy/.env
npm run dev               # http://127.0.0.1:8787, the emulator reaches it at http://10.0.2.2:8787
npm test

# App (development build; Expo Go does not work with Mobile Wallet Adapter)
cd app
npm install
npm run android
```

The app reads `EXPO_PUBLIC_PROXY_URL` and `EXPO_PUBLIC_SOLANA_RPC_URL` (see `app/.env.example`).

## Built during the hackathon (from Dec 1, 2026)

All code in this repository was written during the hackathon.

- App scaffold from the official Solana Mobile template, configured for devnet.
- CoinGecko proxy with query validation, caching, ticker filtering and statistics, covered by unit tests.

## Not built yet

- Written but not yet verified on a device: a hidden developer screen that connects through Seeker Connect, signs in with Solana, signs a message and verifies it locally, requests a devnet airdrop, sends a devnet memo transaction and shows the proxy's CoinGecko data
- Today screen (fair rate for USDT and USDC in local currency)
- Check a deal (parse an offer like "vendo 200 usdt a 1540" and rate it Fair, Expensive or Too good to be true)
- Witness (Solana Pay request, watch the chain, catch fake tokens and short payments)
- Receipt (both parties sign, hash anchored on devnet, .skr names, Seeker Genesis Token badge)
- Judge mode (devnet demo payer that sends real test USDC or a labeled fake token)
- Release APK and the "Judge in 60 seconds" path

## License

Apache-2.0 (inherited from the Solana Mobile template; see `app/LICENSE`).
