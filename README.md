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

On Windows, the native build can fail with `ninja: error: mkdir(...)` (path too long). Install CMake 3.31.6 from Android Studio's SDK Manager (SDK Tools tab, tick Show Package Details) and add `cmake.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk\\cmake\\3.31.6` to `app/android/local.properties`. Its ninja handles long paths.

The app reads `EXPO_PUBLIC_PROXY_URL` and `EXPO_PUBLIC_SOLANA_RPC_URL` (see `app/.env.example`).

## Built during the hackathon (from Dec 1, 2026)

All code in this repository was written during the hackathon.

Verified on an Android 16 emulator (Pixel 8 profile) with live CoinGecko data through the local proxy:

- **Today:** the fair range for USDT or USDC in ARS, BRL, MXN, CLP or EUR, the CoinGecko price with its 24 h change, how far local exchanges trade from it, a 30-day chart, and the local exchange evidence (exchange, price, 24 h volume, spread). The range widens when fewer than 3 exchanges report. "Updated X s ago" and "Data by CoinGecko API" on each card. Screenshots: [`docs/evidence/m1-today-ars-en.png`](docs/evidence/m1-today-ars-en.png), [`docs/evidence/m1-today-chart-evidence-en.png`](docs/evidence/m1-today-chart-evidence-en.png).
- **Check a deal:** paste an offer (or try an example). Testigo reads the side, amount, rate, coin and currency, including Spanish number formats ("1.560", "1540,50") and slang ("lucas", "c/u", "u$d"), shows what it understood, lets you fix any field, and gives a verdict: Fair, Expensive or Too good to be true, with totals and the gap in % and local currency. Too good to be true shows a scam warning and a "Witness this deal" button that opens a placeholder. Screenshots: [`docs/evidence/m1-check-too-good-es.png`](docs/evidence/m1-check-too-good-es.png), [`docs/evidence/m1-check-scam-warning-es.png`](docs/evidence/m1-check-scam-warning-es.png).
- **Share intake:** Testigo appears in Android's share sheet for text; a shared offer opens Check a deal already filled in (tested with an adb SEND intent). Screenshots: [`docs/evidence/m2-share-sheet.png`](docs/evidence/m2-share-sheet.png), [`docs/evidence/m2-share-intake-es.png`](docs/evidence/m2-share-intake-es.png).
- **Spanish and English:** follows the device language, with an ES/EN toggle that is remembered.
- App scaffold from the official Solana Mobile template, configured for devnet.
- CoinGecko proxy with query validation, caching, ticker filtering and statistics, covered by unit tests.
- Pure, unit-tested offer parser (38 real-world offer messages), fair range and verdict logic. CI runs typecheck, lint and tests.

## Not built yet

- Written but not yet verified on a device: a hidden developer screen that connects through Seeker Connect, signs in with Solana, signs a message and verifies it locally, requests a devnet airdrop, sends a devnet memo transaction and shows the proxy's CoinGecko data
- Live data in an installed build without the local proxy (the hosted proxy is not deployed yet)
- Custom app icon (the template icon is still used)
- Witness (Solana Pay request, watch the chain, catch fake tokens and short payments)
- Receipt (both parties sign, hash anchored on devnet, .skr names, Seeker Genesis Token badge)
- Judge mode (devnet demo payer that sends real test USDC or a labeled fake token)
- Published release APK and the "Judge in 60 seconds" path (a signed release APK builds and runs locally, but it needs the hosted proxy for live data)

## License

Apache-2.0 (inherited from the Solana Mobile template; see `app/LICENSE`).
