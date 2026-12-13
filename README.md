# Testigo

Testigo ("witness") is a native Android app for the Solana Seeker that acts as a witness for person to person dollar deals in Latin America.

> Status: hackathon build on **Solana devnet**. Test tokens are worthless. This README separates what was verified on a device from what is written and unit-tested but still waiting for devnet funds (see [Not built yet](#not-built-yet)).

## What is Testigo

In Argentina and Bolivia people buy and sell USDT and USDC with strangers on WhatsApp or face to face, and they get hurt by bad rates, fake "USDT" tokens (same name and logo, different mint) and short payments. Testigo tells you whether a rate is fair using CoinGecko market data, then watches the chain while you get paid and calls out fake tokens and short amounts before you hand over cash.

<p>
  <img src="docs/evidence/m1-today-ars-en.png" width="200" alt="Today: fair dollar range for ARS">
  <img src="docs/evidence/m3-check-to-witness-es.png" width="200" alt="Check a deal: too good to be true, witness this deal">
  <img src="docs/evidence/m3-qr-en.png" width="200" alt="Witness: Solana Pay request as a QR code">
  <img src="docs/evidence/m3-judge-panel-en.png" width="200" alt="Judge mode: simulate the payer">
</p>

## Judge in 60 seconds

> **Not available yet.** This path needs the hosted proxy on Vercel and a funded devnet demo payer, and both are pending. The release APK will be attached to the GitHub release once the full path has been run from a clean install. Until then, steps 4 to 7 stop with "The demo wallet is out of devnet funds".

1. Install `testigo-1.0.0.apk` from the GitHub release on an Android phone or emulator that has a Mobile Wallet Adapter wallet. On an emulator, install Solana Mobile's Fake Wallet with `npx solana-mobile@latest device install fakewallet`.
2. Open Testigo. **Today** shows the fair USDT range in ARS from live CoinGecko data.
3. Open **Check a deal** and tap the example "Vendo 1000 usdt a 1.420, solo hoy". The verdict is *Too good to be true*.
4. Open the **Witness** tab and connect the wallet. Judge mode, on by default on devnet, adds devnet SOL for fees on first connect.
5. Enter 10 and tap **Show payment QR**. Below the QR, tap **Simulate honest buyer**. The verdict is *Real dollars ✓*.
6. Go back, make a new request and tap **Simulate scammer (fake USDT)**. The verdict is *Fake token ⛔*, with the impostor report. Make one more request and tap **Simulate short payment**. The verdict is *Short amount ⚠️*, showing the expected and received amounts.
7. After *Real dollars ✓*, tap **Create a signed receipt**. You sign the deal hash, the demo counterparty adds its signature, the hash is anchored on devnet, and you can share the receipt.

## How CoinGecko API is used

A small proxy in [`proxy/`](proxy) keeps the CoinGecko API key off the phone. It calls the CoinGecko paid API and returns one shape, `{ data, source: "CoinGecko API", fetchedAt, cached }`. Every screen that shows CoinGecko data says "Data by CoinGecko API" with a link.

| Proxy endpoint | CoinGecko endpoint | Powers |
| --- | --- | --- |
| `GET /rate?vs=ars` | `/simple/price` (tether, usd-coin) | Today and Check a deal: USDT and USDC price in local currency, 24 h change |
| `GET /history?vs=ars&days=30` | `/coins/tether/market_chart` | Today: 30-day chart |
| `GET /tickers?coin=tether&vs=ars` | `/coins/{id}/tickers` | Today and the fair range: local exchange prices (stale and anomalous ones removed), median, p25, p75 |
| (validation) | `/simple/supported_vs_currencies` | Rejects currencies CoinGecko does not support (cached daily) |
| `GET /token-report?expected=tether&received=<mint>` | `/coins/{id}` | Impostor report: the verified token's name, mainnet mint, price and market data |
| | `/onchain/networks/solana/tokens/{mint}/info` | Impostor report: holders, top-10 concentration, GeckoTerminal score, verified flag, linked CoinGecko coin. A 404 means "not tracked by CoinGecko", a red flag |
| | `/onchain/networks/solana/tokens/{mint}?include=top_pools` | Impostor report: price and first pool date of a real mainnet lookalike, shown as a labeled sample |

Market responses are cached for 60 seconds and token reports for 10 minutes. `/token-report` was checked live against the paid API. It returns Tether as verified, with about 2.96 million holders. It returns the devnet test mint as not tracked. It includes the mainnet lookalike sample.

## How Solana Mobile is used

- **Template:** scaffolded with `npx solana-mobile@latest create` from the official `expo-kit-minimal` template. Transactions are built with `@solana/kit`.
- **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`) provides the connect button. It uses the Seeker's built-in wallet and falls back to any **Mobile Wallet Adapter** wallet. Verified on the emulator with Fake Wallet.
- **Sign in with Solana** and **signMessage** are both verified locally with ed25519, on the developer screen in the emulator. The Receipt asks the user to sign the deal hash with signMessage.
- **Solana Pay** transfer requests:
  - The request holds the recipient (the connected wallet), `spl-token` (Circle devnet USDC), the exact amount, a fresh 32-byte reference and the label "Testigo".
  - The app draws it as a QR code. Verified: the on-screen QR decodes to the full request.
  - Testigo finds the payment with `getSignaturesForAddress(reference)`, polling with backoff.
  - It then checks the mint, destination owner, amount and confirmation from the parsed transaction, for both Token and Token-2022.
- **Memo anchoring:** the Receipt's SHA-256 hash goes into a devnet memo transaction signed by the user. Written, but waiting for devnet funds to run.

## Setup

Requirements: Node 24, Android Studio (SDK, emulator), JDK 17 or newer, and an Android emulator or device with a Mobile Wallet Adapter wallet.

```bash
# Proxy
cd proxy
npm install
cp .env.example .env      # put your CoinGecko API key in proxy/.env (judge mode settings are optional)
npm run dev               # http://127.0.0.1:8787; the emulator reaches it at http://10.0.2.2:8787
npm test

# App (development build; Expo Go does not work with Mobile Wallet Adapter)
cd app
npm install
cp .env.example .env.development.local   # points debug builds at the local proxy
npm run android
npm test
```

- **Release builds** always use the hosted proxy (`https://testigo-proxy.vercel.app`) and accept only an `https` override in `EXPO_PUBLIC_PROXY_URL`. The local `10.0.2.2` URL is for debug builds only.
- **Judge mode** on the proxy needs:
  - `DEMO_PAYER_SECRET`, from `scripts/create-demo-payer.ts`;
  - a payer funded with devnet SOL and Circle devnet USDC;
  - `DEMO_IMPOSTOR_MINT`, from `scripts/create-impostor-mint.ts`.

  Without them, the demo endpoints answer with a clear error and the rest of the app works.
- **Windows:** the native build can fail with `ninja: error: mkdir(...)` because the path is too long. To fix it:
  1. In Android Studio's SDK Manager, open the SDK Tools tab, tick Show Package Details and install CMake 3.31.6.
  2. Add `cmake.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk\\cmake\\3.31.6` to `app/android/local.properties`.

## Built during the hackathon (from Dec 1, 2026)

All code in this repository was written during the hackathon. Verified on an Android 16 emulator (Pixel 8 profile) with live CoinGecko data through the local proxy; screenshots are in [`docs/evidence/`](docs/evidence).

- **Today:** the fair range for USDT or USDC in ARS, BRL, MXN, CLP or EUR. It also shows:
  - the CoinGecko price and its 24 h change;
  - how far local exchanges trade from it;
  - a 30-day chart;
  - the local exchange evidence.

  The range widens when fewer than 3 exchanges report.
- **Check a deal:** paste or share an offer. Testigo reads the side, amount, rate, coin and currency, including Spanish number formats and slang. You can fix any field. The verdict is Fair, Expensive or Too good to be true, with totals and the gap. When you are the one receiving dollars, the verdict leads into Witness with the deal's amount.
- **Share intake:** Testigo appears in Android's share sheet for text.
- **Witness** (`m3-witness-tab-en.png`, `m3-qr-en.png`):
  - Connect the wallet and enter the amount you expect. Testigo shows a full-screen Solana Pay QR with the amount in large type and a "Devnet test: real = Circle devnet USDC" note.
  - It watches the chain with a countdown, and the request expires after 15 minutes.
  - **Verify a transaction signature** reads a pasted signature from devnet and judges it (`m3-verify-signature-en.png`).
- **Judge mode panel:** a banner, plus three buttons on the QR screen that ask the proxy's demo payer to pay that exact request. The buttons are disabled above the 50-token cap. Errors are shown in plain words (`m3-judge-panel-en.png`).
- **Judge mode backend:** `/demo/fund`, `/demo/pay` and `/demo/cosign`. They refuse to run unless the RPC's genesis hash is devnet. They also enforce:
  - at most 50 tokens and 0.02 SOL;
  - one funding per wallet;
  - per-IP and per-wallet rate limits;
  - strict zod validation;
  - the payer secret is never logged or returned (tested).
- **Spanish and English** throughout. The app follows the device language and remembers the ES/EN toggle.
- **Branding:** new app icon, store icon and feature graphic. The developer screen exists in debug builds only.
- **Quality:** strict TypeScript, 199 app tests and 64 proxy tests. The tests cover the offer parser, verdicts, the Solana Pay URL, transfer classification against a real devnet transaction, receipt hashing and the judge guards. CI runs typecheck, lint and tests.

## Not built yet

- **Written and unit-tested, not yet run end to end.** These are blocked on devnet funds for the demo payer, because the public faucet is closed:
  - the three live verdicts (Real dollars, Fake token with the impostor report on screen, Short amount);
  - auto-funding a new wallet;
  - the Receipt flow: sign the hash, demo counterparty signature, devnet memo anchor, share.
- **Hosted proxy** on Vercel, and therefore live data in an installed release APK.
- **Release and store:** the published release APK, the timed "Judge in 60 seconds" run, and the dApp Store submission. The listing is drafted in [`docs/dapp-store/`](docs/dapp-store).
- **`.skr` names and the Seeker Genesis Token badge:** not built and not tested.
- **Mainnet:** the mainnet USDT and USDC mints are configured, but Testigo runs on devnet only.

## License

Apache-2.0 (inherited from the Solana Mobile template; see `app/LICENSE`).
