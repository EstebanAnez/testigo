<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/testigo-brand-kit/logo/testigo-wordmark-dark.svg">
    <img src="docs/testigo-brand-kit/logo/testigo-wordmark.svg" width="320" alt="Testigo">
  </picture>
</p>

# Testigo

Testigo ("witness") is a native Android app for the Solana Seeker that protects people who trade dollars person to person in Latin America. It tells you whether a USDT rate is fair from live CoinGecko data, then watches Solana while you get paid and calls out fake tokens and short payments before you hand over cash.

[![Testigo demo video](https://img.youtube.com/vi/mo7wvjigmIk/maxresdefault.jpg)](https://youtu.be/mo7wvjigmIk)

**Demo video:** [Watch the 3-minute demo](https://youtu.be/mo7wvjigmIk)

<p>
  <img src="docs/dapp-store/screenshots/2-check-a-deal.png" width="200" alt="Check a deal: too good to be true">
  <img src="docs/dapp-store/screenshots/3-witness-qr.png" width="200" alt="Witness: Solana Pay request waiting for payment">
  <img src="docs/dapp-store/screenshots/5-fake-token.png" width="200" alt="Fake token: expected and received mints compared, not tracked by CoinGecko">
  <img src="docs/dapp-store/screenshots/7-receipt.png" width="200" alt="Receipt: both signatures verified, anchored on Solana">
</p>

More screenshots: [Today, Real dollars and Short amount](docs/dapp-store/screenshots), and [evidence from testing](docs/evidence).

**Built during the hackathon (first commit Dec 12, 2026)** for the Superteam × CoinGecko Long Tail hackathon (Seeker Mobile Apps track).

> Status: hackathon build on **Solana devnet**. Test tokens are worthless. Everything under [Built](#built-during-the-hackathon) was run on an Android emulator; planned work is under [Not built yet](#not-built-yet).

## Judge it in a few minutes

1. **Install** the APK from the [latest GitHub release](https://github.com/EstebanAnez/testigo/releases/latest) on an Android phone or emulator. Testigo needs a Mobile Wallet Adapter wallet: on an emulator, install Solana Mobile's Fake Wallet with `npx solana-mobile@latest device install fakewallet`.
2. **Open** Testigo. **Today** shows the fair USDT range in ARS from live CoinGecko data.

   If Today says No internet right after the emulator starts, tap Try again.
3. **Check a deal:** tap the example "Vendo 1000 usdt a 1.420, solo hoy", or share any chat message to Testigo from Android's share sheet. The verdict is *Too good to be true*.
4. **Connect:** open the **Witness** tab and tap **Connect with Seeker**, then approve in the wallet. Fake Wallet shows "Verification failed" there: that is expected, because the app's identity link is this GitHub page. Judge mode (on by default on devnet) adds 0.02 devnet SOL for fees the first time.
5. **The three judge buttons:** keep the amount at 1 and tap **Show payment QR**, then **Simulate the payer** below the QR:
   - **Simulate scammer (fake USDT)** → *Fake token*; open **Why?** to see the mint comparison;
   - **Simulate short payment** → *Short amount*, with expected and received;
   - **Simulate honest buyer**, last → *Real dollars*. Stay on this screen for the receipt.

   Each request is paid once: tap **New request** to get a new QR before the next button.
6. **The Receipt:** on *Real dollars*, tap **Create a signed receipt**. Sign with your wallet, ask the demo counterparty to sign, then **Anchor the hash**: the receipt's hash lands in a devnet memo you can open in Solana Explorer.
7. **Your deals:** on the **Witness** tab, tap **Your deals** (top right) to see every verdict so far, with the receipt's hash and Explorer links.

Each full run spends 1.8 worthless devnet USDC from the shared demo wallet (1 for the honest buyer, 0.8 for the short payment; the scammer case costs nothing). Please keep the amount at 1 so the supply lasts for every judge.

**Measured** on 2026-12-14 with the v1.1.1 release APK on an Android 16 emulator (Pixel 8 profile), after a clean install of Testigo and Fake Wallet, against the hosted proxy. The judge steps above were run again on 2026-12-15 with the v1.2.1 release APK, also on a clean install, and gave the same results; the times were not measured again:

| Step | Result | Time |
| --- | --- | --- |
| Install and first open | Today with live CoinGecko prices | 9 s from starting the install (3 s of it installing) |
| Later cold starts | Today with live prices | 4.2 to 5.8 s over 5 starts |
| Share an offer from a chat (measured on v1.1.0) | *Too good to be true* | at once |
| Simulate honest buyer | *Real dollars* | 4.7 s after the tap |
| Simulate short payment | *Short amount* | 4.7 s after the tap |
| Simulate scammer | *Fake token* with the mint comparison | 5.3 s after the tap |
| Receipt memo, approved after 3 s | *Anchored on Solana*, finalized, same hash on chain | about 15 s after the tap, 5 s after approving |

Take your time approving. Connect was tested with 60 s before tapping Approve and signing with 45 s; signing also survives switching apps and a locked screen. The receipt memo needs one approval:

- **Within 30 s:** it is anchored at the first try.
- **Slower (tested at 60 s):** a devnet transaction expires after about 38 s, so Testigo builds a fresh memo and opens the wallet once more by itself. Approve that one and it is anchored.
- **Only if the second approval is too slow as well,** Testigo shows **Try again** and keeps the deal.

## What to look for

- **The address mismatch:** on *Fake token*, the expected USDT mint (verified by CoinGecko) and the received mint are shown side by side, with every differing group highlighted. The token's name says "Tether USD"; only the mint tells the truth.
- **The verdicts** come from the chain, not from the payer's screen: Testigo finds the payment by its Solana Pay reference and checks mint, owner, amount and confirmation.
- **The onchain receipt:** both signatures are verified on the phone, and the hash is anchored in a devnet memo (`testigo-receipt-v1:<hash>`) that anyone can check in Explorer.

![How Testigo works](docs/images/how-it-works.png)

## How CoinGecko API is used

A small proxy in [`proxy/`](proxy) keeps the CoinGecko API key off the phone. It calls the CoinGecko paid API and returns one shape, `{ data, source: "CoinGecko API", fetchedAt, cached }`. Every screen that shows CoinGecko data says "Data by CoinGecko API" with a link.

| Proxy endpoint | CoinGecko endpoint | Powers |
| --- | --- | --- |
| `GET /rate?vs=ars` | `/simple/price` (tether, usd-coin; local currency and usd in one call) | Today and Check a deal: USDT and USDC price in local currency, 24 h change |
| | same call, the `usd` price | **Dollar peg check:** a warning on Today and Check a deal when USDT or USDC is more than 1% away from $1, otherwise "On its $1 peg" |
| `GET /history?vs=ars&days=30` | `/coins/tether/market_chart` | Today: 30-day chart |
| `GET /tickers?coin=tether&vs=ars` | `/coins/{id}/tickers` | Today and the fair range: local exchange prices (stale and anomalous ones removed), median, p25, p75 |
| (validation) | `/simple/supported_vs_currencies` | Rejects currencies CoinGecko does not support (cached daily). `bob` and `uyu` skip it: CoinGecko [prices them on `/simple/price`](https://docs.coingecko.com/docs/fiat-currencies-support) but leaves them out of this list |
| `GET /token-report?expected=tether&received=<mint>` | `/coins/{id}` | Impostor report: the verified token's name, mainnet mint, price and market data |
| | `/onchain/networks/solana/tokens/{mint}/info` | Impostor report: holders, top-10 concentration, verified flag, linked CoinGecko coin. A 404 means "not tracked by CoinGecko", a red flag |
| | `/onchain/networks/solana/tokens/{mint}?include=top_pools` | Impostor report: price and first pool date of a real mainnet lookalike, shown as a labeled sample |

Market responses are cached for 60 seconds and token reports for 10 minutes. `/token-report` was checked live against the paid API. It returns Tether as verified, with about 2.96 million holders. It returns the devnet test mint as not tracked. It includes the mainnet lookalike sample.

## How Solana Mobile is used

- **Template:** scaffolded with `npx solana-mobile@latest create` from the official `expo-kit-minimal` template. Transactions are built with `@solana/kit`.
- **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`) provides the connect button. It uses the Seeker's built-in wallet and falls back to any **Mobile Wallet Adapter** wallet. Verified on the emulator with Fake Wallet.
- **signMessage:** the Receipt asks the user to sign the deal hash, and the signature is verified on the phone with ed25519.
- **Solana Pay** transfer requests:
  - The request holds the recipient (the connected wallet), `spl-token` (Circle devnet USDC), the exact amount, a fresh 32-byte reference and the label "Testigo".
  - The app draws it as a QR code. Verified: the on-screen QR decodes to the full request.
  - Testigo finds the payment with `getSignaturesForAddress(reference)`, polling with backoff.
  - It then checks the mint, destination owner, amount and confirmation from the parsed transaction, for both Token and Token-2022.
- **Memo anchoring:** the Receipt's SHA-256 hash goes into a devnet memo transaction (`testigo-receipt-v1:<hash>`) signed by the user's wallet. When the wallet can sign without sending (Fake Wallet can), Testigo submits it itself, so there is one prompt; otherwise the wallet signs and sends. Verified on devnet: the finalized memo carries the same hash as the screen.
- **Slow wallet approvals:** each Mobile Wallet Adapter handoff runs under a short Android foreground service (a local Expo module, `app/modules/wallet-handoff`), so Android does not freeze Testigo and drop the wallet session while the wallet is in front. A dropped connect or signMessage is retried once automatically; an expired memo is rebuilt with a fresh blockhash, signed and sent once more.
- **Seeker features:** under **Why?**, a verdict shows whether the payer's wallet holds a **Seeker Genesis Token** (one per Seeker phone).
  - The proxy checks it on mainnet with Solana Mobile's `@solana-mobile/skr-genesis-token` (`GET /sgt/:address`, read-only, cached for 10 minutes).
  - It is information only: it never changes a verdict, and if the check fails the line is not shown.
  - The endpoint was checked live against mainnet wallets that hold the token and wallets that do not. In the app, only the "No Seeker Genesis Token" case was seen, because the demo payer holds none ([screenshot](docs/evidence/v120-seeker-genesis-token-en.png)). Not tested on a real Seeker.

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
  - optionally `DEMO_IMPOSTOR_MINT`, from `scripts/create-impostor-mint.ts`; without it the devnet impostor mint in `proxy/src/demo/config.ts` is used.

  Without them, the demo endpoints answer with a clear error and the rest of the app works.
- **Windows:** the native build can fail with `ninja: error: mkdir(...)` because the path is too long. To fix it:
  1. In Android Studio's SDK Manager, open the SDK Tools tab, tick Show Package Details and install CMake 3.31.6.
  2. Add `cmake.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk\\cmake\\3.31.6` to `app/android/local.properties`.

## Built during the hackathon

All code in this repository was written during the hackathon, starting from Solana Mobile's `expo-kit-minimal` template. Verified on an Android 16 emulator (Pixel 8 profile) with live CoinGecko data, on debug builds through the local proxy and on the release APK through the hosted proxy; screenshots are in [`docs/evidence/`](docs/evidence).

- **Today:** the fair range for USDT or USDC in ARS, BOB, BRL, MXN, CLP, UYU or EUR. It also shows:
  - the CoinGecko price and its 24 h change;
  - how far local exchanges trade from it;
  - a 30-day chart;
  - the local exchange evidence.

  The range widens when fewer than 3 exchanges report.
- **Bolivia and Uruguay (v1.2.1):** CoinGecko has no local exchange prices and no price history in BOB or UYU, so the range is its global price plus a 4% margin. The app says so and shows no chart (`v121-today-bob-en.png`). On Dec 15, 2026 CoinGecko's USDT price was 12.01 BOB, against an official rate of 11.87.
- **Dollar peg check (v1.2.1):** the warning was seen only with a simulated $0.97 price, because both coins are on their peg.
- **Check a deal:** paste or share an offer. Testigo reads the side, amount, rate, coin and currency, including Spanish number formats and slang. You can fix any field. The verdict is Fair, Expensive or Too good to be true, with totals and the gap. When you are the one receiving dollars, the verdict leads into Witness with the deal's amount.
- **Share intake:** Testigo appears in Android's share sheet for text.
- **Witness** (`m3-witness-tab-en.png`, `m3-qr-en.png`):
  - Connect the wallet and enter the amount you expect. Testigo shows a full-screen Solana Pay QR with the amount in large type and a "Devnet test: real = Circle devnet USDC" note.
  - It watches the chain with a countdown, and the request expires after 15 minutes.
  - **Verify a transaction signature** reads a pasted signature from devnet and judges it (`m3-verify-signature-en.png`).
- **Judge mode panel:** a banner, plus three buttons on the QR screen that ask the proxy's demo payer to pay that exact request. The buttons are disabled above the 50-token cap. Errors are shown in plain words (`m3-judge-panel-en.png`).
- **Live verdicts** on devnet, from the demo payer's real transfers:
  - *Real dollars ✓* (`m3-release-verdict-real-en.png`);
  - *Fake token ⛔* with the impostor report: what you received (name on chain, token program, mint, "Not tracked by CoinGecko") next to CoinGecko-verified USDT (price, market cap, volume, holders, mainnet mint) and a labeled mainnet lookalike sample (`m3-release-verdict-fake-en.png`, `m3-impostor-report-en.png`);
  - *Short amount ⚠️* with expected, received and missing amounts (`m3-release-verdict-short-en.png`).
- **Auto-funding:** a newly connected wallet gets 0.02 devnet SOL once, for fees (`m3-release-autofund-en.png`).
- **Receipt:** after *Real dollars*, you sign the deal's SHA-256 hash with your wallet, the demo counterparty cosigns, both signatures are verified on the phone, the hash is anchored in a devnet memo and the receipt can be shared as text (`m3-release-receipt-anchored-en.png`, `m3-receipt-share-en.png`). If the network drops while confirming, the memo is kept and a **Check again** button appears.
- **Share from a chat:** selecting an offer in a chat and sharing it opens Check a deal with the text filled in and the verdict shown (tested from Chrome's share sheet).
- **Judge mode resilience:** `/health` and `/demo/info` report the demo wallet's devnet SOL and USDC, read once per 30 s however many judges ask (checked live on the local proxy, where 40 parallel requests all answered 200; the hosted proxy reports the same fields). The proxy and the app retry a devnet request on a second public endpoint (`devnet.rpcpool.com`) when the first one fails at the HTTP level, such as a rate limit (covered by tests; `devnet.rpcpool.com` was checked by hand for every method Testigo uses). The judge sheet shows a plain warning when the demo wallet runs low; this warning is covered by proxy tests but was not seen in the app, because the demo wallet has not run low.
- **Your deals (v1.2.0):** each verdict (real, short or fake) is saved on the phone with its amount, token, time and Explorer link, plus the receipt's hash and memo once anchored. The list survives a restart, **Clear all** deletes it, and Android backup is off so it is not copied anywhere (`v120-your-deals-en.png`).
- **Hosted proxy:** `https://testigo-proxy.vercel.app`, used by release builds.
- **Judge mode backend:** `/demo/fund`, `/demo/pay` and `/demo/cosign`. They refuse to run unless the RPC's genesis hash is devnet. They also enforce:
  - at most 50 tokens and 0.02 SOL;
  - one funding per wallet;
  - per-IP and per-wallet rate limits;
  - strict zod validation;
  - the payer secret is never logged or returned (tested).
- **Spanish and English** throughout. The app follows the device language and remembers the ES/EN toggle.
- **Branding (v1.1.0):** the brand kit in [`docs/testigo-brand-kit/`](docs/testigo-brand-kit) is used for the app icon, the Android adaptive and themed icon, the splash and the dApp Store icon and banner. The animated mark (`HalvesMark`) joins on the splash handoff and on *Real dollars* and *Fair*, misses on *Fake token* and *Too good*, stops short on *Short amount* and *Expensive*, and breathes while Witness watches the chain, with haptics; with reduced motion it only cross-fades. Illustrations sit on the verdicts, the Witness intro and waiting state, the Receipt, and the Today loading, offline and empty states (each with a retry button). Screenshots: [`docs/evidence/brand/`](docs/evidence/brand). The developer screen exists in debug builds only.
- **Quality:** strict TypeScript, 276 app tests and 85 proxy tests. The tests cover the offer parser, verdicts, the Solana Pay URL, transfer classification against a real devnet transaction, receipt hashing and the judge guards. CI runs typecheck, lint and tests.

## Not built yet

- **dApp Store submission:** the listing, screenshots and [steps](docs/dapp-store/SUBMIT.md) are in [`docs/dapp-store/`](docs/dapp-store), but nothing has been submitted.
- **A real Seeker device:** everything was tested on an emulator with Fake Wallet, not on a Seeker.
- **`.skr` names:** not built.
- **Sign in with Solana:** tried only on the developer screen of debug builds; the released app connects the wallet without it.
- **Mainnet:** the mainnet USDT and USDC mints are configured, but Testigo runs on devnet only.
- **Onboarding and an image share card:** the brand kit has art for them, but the app has neither yet; receipts are shared as text. A past receipt cannot be reopened from Your deals, only its hash and links.

## Privacy

No accounts, ads, analytics or tracking. See the [privacy policy](docs/PRIVACY.md).

## License

[Apache-2.0](LICENSE), inherited from the Solana Mobile template.
