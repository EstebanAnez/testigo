# Testigo: project plan

Read this file first in every session.

- **Event:** Superteam × CoinGecko "Long Tail" hackathon, Seeker Mobile Apps track
- **Deadline:** Dec 15, 2026, 23:59 UTC (5:59 PM US Central)
- **Builder:** Esteban, solo. Windows laptop (Acer), VS Code + PowerShell, folder `Documents\Testigo`.
- Esteban has never built an Android app: explain every command before he runs it, and say exactly what to click in any program outside VS Code.

## What Testigo is

Testigo ("witness") is the witness for person to person dollar deals in Latin America. In Bolivia and Argentina, people buy and sell USDT/USDC with strangers on WhatsApp or face to face, and get scammed with bad rates, fake "USDT" tokens (same name and logo, different mint) and short payments.

1. **Today:** shows the fair rate for USDT and USDC in the user's currency (ARS default) from CoinGecko: the price plus the median and range of local exchange tickers, excluding stale ones.
2. **Check a deal:** the user pastes or shares an offer like "vendo 200 USDT a 1540". Testigo parses side, amount and rate, compares with the fair range, and returns **Fair**, **Expensive** or **Too good to be true** (scam warning), with totals in ARS and USD.
3. **Witness:** creates a Solana Pay transfer request (the user's wallet, the real USDT or USDC mint, exact amount, unique reference) shown as a full screen QR. It watches the chain and shows:
   - **Real dollars ✓**: correct mint, full amount, confirmed
   - **Fake token ⛔**: wrong mint, with an impostor report from CoinGecko onchain token data (name, age, holders, liquidity)
   - **Short amount ⚠️**

   The user can also paste a transaction signature to verify.
4. **Receipt:** both parties sign the deal details plus the transaction signature with their wallets (`signMessage`), and a hash is anchored with a devnet memo transaction. Shows .skr names and a Seeker Genesis Token badge when present.

**Judge mode** (devnet, default on first launch): judges have one emulator and one wallet, so the proxy will hold a devnet only demo payer that can send the judge real devnet test USDC or a deliberately fake "Tether USD" devnet token through the Solana Pay reference. The judge then watches Testigo catch both cases, and signs the receipt with their own wallet. Label all test tokens honestly.

## Hard track requirements (never violate)

- Scaffold from an official template with `npx solana-mobile@latest create` (see templates.solanamobile.com). Prefer the Expo + React Native template that includes Seeker Connect (believed to be `expo-kit-minimal`; check the current list, and record the choice and the reason).
- Native Android only. No PWA, Bubblewrap, webshell or web wrapper. Expo Go won't work; use a custom development build (`npx expo run:android`).
- Wallet: connect and sign through Seeker Connect, with Mobile Wallet Adapter fallback so Solana Mobile's Fake Wallet works on an emulator. Judges install the APK and run connect and sign themselves, so it must work end to end on devnet.
- CoinGecko is the core data source (Analyst plan key, pro-api.coingecko.com), attributed as "Data by CoinGecko API" wherever its data appears, following https://brand.coingecko.com/resources/attribution-guide.
- The API key never ships in the APK and is never committed. It lives only in a small proxy in `/proxy`. Commit `.env.example` files only; `.gitignore` excludes every `.env`.
- Never claim a feature in the README that isn't working in code.

## Tools

Check the official Solana Mobile and CoinGecko documentation (skills packages and MCP servers) for every Solana Mobile and CoinGecko decision, instead of guessing APIs.

```powershell
npx skills add solana-mobile/solana-mobile-skills -g -y
npx skills add coingecko/skills -g -y
# CoinGecko MCP servers (add them to your editor's MCP client):
#   https://mcp.pro-api.coingecko.com/mcp
#   https://docs.coingecko.com/mcp
```

## Rules for the whole project

- Commits: Esteban is the only contributor. No co-author lines, no tool attribution lines, and no session links in commits, PR descriptions or code comments.
- Small, frequent commits with clear messages.
- Ask before deleting files or installing anything globally.
- If a step takes more than about 20 minutes to unblock, say so and suggest the fastest workaround.
- Never ask for the API key in chat; Esteban pastes it into `/proxy/.env` himself.

## Milestone 0: feasibility (no app features yet)

Status: `[ ]` to do, `[~]` partly works, `[x]` works, `[!]` failed

- [x] **1. Check the machine:** (2026-12-13: cmdline-tools installed from Google's manifest; sdkmanager and avdmanager work) Node LTS, npm, git, JDK 17, Android Studio (SDK, Platform Tools, Emulator, Google APIs x86_64 image), ANDROID_HOME and PATH, hardware acceleration, long paths if needed.
- [x] **2. Emulator and Fake Wallet:** (2026-12-13: AVD testigo_pixel, Android 16 google_apis x86_64, 3 GB; Fake Wallet 2.3.0 installed and key generated; evidence docs/evidence/m0-fakewallet-first-open.png) create and start a Pixel class emulator; install Fake Wallet (Solana Mobile CLI if supported, otherwise the APK from github.com/solana-mobile/mobile-wallet-adapter/releases with `adb install`); open it once so it creates its key.
- [x] **3. Scaffold and run:** (2026-12-13: debug build runs on testigo_pixel after the CMake 3.31.6 fix, see DECISIONS) app name `testigo`, package `com.estebananez.testigo`, devnet; development build running on the emulator.
- [~] **4. Prove the wallet flow on devnet:** (2026-12-13 on the emulator: connect via Seeker Connect falling back to Fake Wallet, SIWS verified locally, sign message verified (ed25519), airdrop shows the faucet fallback, kill/reopen keeps the authorization, disconnect then reconnect prompts again; evidence docs/evidence/m0-*.png. Memo transaction NOT run: the public faucet is closed and the wallet has 0 SOL, see WAITING 1) temporary test screen: connect with Fake Wallet, sign a message, sign and send a devnet memo transaction (airdrop first if needed). Show address, message signature, transaction signature and a devnet explorer link.
- [~] **5. CoinGecko proxy:** (2026-12-13: live with the paid key locally; the three results show on the dev screen, docs/evidence/m0-dev-screen-proxy-data.png; Vercel deploy waits for Esteban, WAITING 3) `/proxy` (Node + TypeScript + Hono, deployable to Vercel later), reads `COINGECKO_API_KEY` from `/proxy/.env`, 60 second cache. The emulator reaches the PC at 10.0.2.2. Show the three results on the test screen with "Data by CoinGecko API".
  - `GET /rate?vs=ars`: USDT and USDC price (`/simple/price`)
  - `GET /history?vs=ars&days=30`: USDT price history (`/coins/tether/market_chart`)
  - `GET /tickers?coin=tether&vs=ars`: non-stale tickers whose target is ARS, with exchange name, price, volume and trust score, plus the median (`/coins/{id}/tickers`)
- [x] **6. Plan judge mode (don't build):** Milestone 3 notes written below.
- [x] **7. Repo hygiene:** (pushed to github.com/EstebanAnez/testigo on 2026-12-12) `git init`, `.gitignore` (node_modules, every .env, Android build outputs, keystores), README skeleton, first commit, public repo `EstebanAnez/testigo`, push. README sections: "What is Testigo", "Judge in 60 seconds", "How CoinGecko API is used", "How Solana Mobile is used", "Setup", "Built during the hackathon (from Dec 1, 2026)", "Not built yet".

At the end of Milestone 0: stop and give a checklist (works / partly works / failed), what's left, and anything to do by hand.

## Milestones 1 and 2: task list (Phase I, written 2026-12-13)

### Facts that shape the design (measured with the paid API on 2026-12-13)

- CoinGecko's aggregated price (`/simple/price`, vs=ars) was **ARS 1,631** per USDT; the only local exchange markets (Binance, Bitso) traded at **ARS 1,757 to 1,763** (+8%). Argentina's "crypto dollar" premium is real and large.
- Local fiat tickers exist for ARS (Binance, Bitso; USDC only Binance), BRL (Binance, Foxbit), MXN (Binance, Bitso), CLP (Buda), EUR (Kraken, Bitstamp). `trust_score` is null for all of them.
- **BOB, COP, PEN, VES, PYG, UYU are not CoinGecko vs currencies.** Bolivia cannot get a CoinGecko fair rate.

### Fair band (pure function `computeFairBand`, app/features/market)

- **Anchor:** CoinGecko aggregated price for the coin in the chosen currency (`/rate`).
- **Evidence:** filtered local exchange tickers (`/tickers`): which exchanges, prices, spread. Never presented as "the market" on its own.
- **Band:** `low = min(anchor, evidenceMin) * (1 - margin)`, `high = max(anchor, evidenceMax) * (1 + margin)`, so the band always contains both the global rate and every local exchange price.
- **Margin widens with thin evidence:** 1.5% with 3+ exchanges, 2.5% with 1 to 2, 4% with none (anchor only).
- **Premium line:** when local exchanges exist, show "Local exchanges trade X% above/below CoinGecko's global rate".
- Freshness: show "updated N s ago" from the proxy's `fetchedAt`; mark stale after 5 minutes.

### Verdict (pure function `judgeOffer`)

Perspective is always the reader of the offer. "vendo" (author sells USDT) means the reader buys; "compro" (author buys) means the reader sells.

| Reader | Price vs band | Verdict |
| --- | --- | --- |
| buys | above `high` | **Expensive** |
| buys | inside band, or up to 2% under `low` | **Fair** |
| buys | more than 2% under `low` | **Too good to be true** (sellers do not undercut every exchange; typical of fake tokens, reversed bank transfers, short payments) |
| sells | below `low` | **Expensive** (bad rate for you) |
| sells | inside band, or up to 2% over `high` | **Fair** |
| sells | more than 2% over `high` | **Too good to be true** (buyers do not overpay every exchange; typical of fake payment receipts) |
| any | currency without a CoinGecko rate (BOB) | **No fair rate**: show parsed totals only and say why |

Shown with the verdict: totals in fiat and USD, gap in % and in fiat versus the nearest band edge, and versus the CoinGecko rate and the local exchange median when available. Too good to be true shows a short scam warning and a "Witness this deal" button (placeholder screen until Milestone 3).

### Offer parser (pure function `parseOffer`, app/features/deal)

Output: `{ side: 'sell'|'buy'|null, asset: 'USDT'|'USDC'|'USD'|null, amount, rate, fiat: 'ARS'|'BOB'|...|null, total, notes[] }`, every field nullable and correctable in the UI.

- Side: vendo/vendemos/venta/ofrezco/sell = author sells; compro/compramos/busco/necesito/buy = author buys.
- Asset: usdt, tether, usdc, u$d, u$s, usd, dólares/dolares, verdes, "dls".
- Fiat: pesos/ars/$ (Argentina default), bs/bob/bolivianos, reales/brl, mxn.
- Numbers: "1.540" and "1540" are 1540; "1.540,50" and "1540,50" are 1540.5; "6,96" is 6.96; "1,535" with three decimals after a comma in ARS context is 1535; "1.5k"/"1,5k" is 1500; **"lucas"** multiplies by 1000 ("300 lucas" = ARS 300,000; "1,54 lucas" = 1540).
- Rate cues: "a", "@", "x", "por", "c/u", "cada uno"; "1540 x usdt" means rate 1540. Amount cues: the number next to the asset word.
- If only total and amount are present, derive rate; if rate is implausible for the fiat (ARS rate under 100 with "lucas" absent), add a note instead of guessing.
- Tests: at least 30 real-world strings, including "vendo 200 usdt a 1540", "compro 500 u$d a 1.535", "1540 x usdt", "200 dólares a 6,96 bs", "Vendo 1.000 USDT @ 1.545,50", "compro usdc 300 a 1550 pesos", "te dejo 100 usdt en 154 lucas", emojis, line breaks, uppercase, missing fields.

### Screens and navigation (expo-router, matching the template)

- `app/(tabs)/index.tsx` **Today**: coin switch (USDT/USDC), currency picker (ARS default; BRL, MXN, CLP, EUR), headline fair band, CoinGecko rate, premium line, 30 day chart, exchange evidence list, updated N s ago, "Data by CoinGecko API". Loading skeleton, empty (no tickers), offline (cached data plus banner) and error (retry) states.
- `app/(tabs)/check.tsx` **Check a deal**: paste box (prefilled from share intake), parsed fields as editable chips, verdict card, totals, warning, Witness button.
- `app/witness.tsx` placeholder until Milestone 3; `app/dev.tsx` stays behind the hidden gesture.
- Data fetching: React Query (already in the template) against the proxy, `staleTime` 30 s, `refetchInterval` 60 s on Today, retry 2.
- Chart: no new chart library; draw the 30 day line with react-native-svg only if it is already a dependency, otherwise a simple bar sparkline from Views (no new dependency).
- Styling: the template's plain `StyleSheet` with a small theme module (colors, spacing, type scale). High contrast, 48 dp minimum touch targets, one primary action per screen.
- i18n: a tiny typed dictionary (es, en) chosen from the device locale (`expo-localization` only if already installed; otherwise `Intl.DateTimeFormat().resolvedOptions().locale`), with a manual toggle stored in AsyncStorage (already a dependency).
- Share intake: `expo-sharing` (SDK 58) `useIncomingShare()` with the config plugin `android.enabled` and `singleShareMimeTypes: ["text/plain"]`, routed through `app/+native-intent.ts` to Check a deal. Experimental per Expo docs; test with `adb shell am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT "..."`.

## Milestone 3 notes: judge mode

Status 2026-12-13: payer created; scripts written and typechecked; the mint, transfers and verification wait for faucet SOL (scripts in `/scripts`, public addresses in `scripts/devnet.json`):

- **Demo payer:** `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`. Secret only in `proxy/.env` as `DEMO_PAYER_SECRET` (devnet only). Funding: the public devnet RPC faucet is closed (HTTP 410), so SOL comes from faucet.solana.com (manual, see WAITING_FOR_ESTEBAN.md).
- **Devnet USDC:** `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` (Circle docs, Solana Devnet). Classic SPL Token program. Funded from faucet.circle.com (manual, 20 USDC per 2 hours).
- **Impostor mint:** Token-2022 with the MetadataPointer + TokenMetadata extensions (name "Tether USD", symbol "USDT", 6 decimals, metadata JSON in `docs/token/impostor-usdt.json` saying it is a worthless Testigo demo token on devnet, plus an on-chain `warning` field). Chosen over Metaplex because Token-2022 metadata lives in the mint itself (one program, no extra account or dependency) and Phantom, Solflare and explorers read it.
- **Witness loop:** `send-referenced-transfer.ts` adds a fresh reference key as a read-only account on `transferChecked`; `verify-reference.ts` finds it with `getSignaturesForAddress(reference)` and classifies the jsonParsed transaction with `classifyTransfer` (real, short, fake token, failed, nothing received) from `app/features/witness/witness-core.ts`.
- **Solana Pay library:** `@solana/pay` 1.2.0 is built on `@solana/kit` 8.6 (compatible), but its entry imports `@solana/qr-code-styling` (browser canvas) and its `validateTransfer` only throws, so it cannot report "fake token" versus "short". Testigo implements the needed subset (URL encode/parse, reference lookup, verdicts) in the witness core.
- **Proxy demo payer endpoint (to build):** `POST /demo/pay { wallet, kind: 'usdc'|'impostor', amount, reference }`. Refuses unless `getGenesisHash()` equals devnet's `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`; rate limit per wallet (for example 3 per hour, in memory plus Vercel KV if available); caps amounts (max 5 USDC, 5 fake USDT); also drips 0.01 SOL to the judge wallet once so it can pay the receipt memo fee (the public faucet is closed).
- **Impostor report (research):** devnet mints are not indexed by CoinGecko onchain. Design: for the expected token show CoinGecko verified data (`/onchain/networks/solana/tokens/{USDT mainnet mint}`); treat "not tracked by CoinGecko" as a warning signal; if a real mainnet lookalike exists, show its report clearly labeled "Sample: a real lookalike on mainnet". MCP checks on 2026-12-13 (`/onchain/networks/solana/tokens/{address}` and `/info`):
  - Real USDT `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB`: coingecko_coin_id `tether`, gt_verified true, gt_score 79, 2,962,919 holders, top 10 hold 60%.
  - Lookalike `HBiHPHC6JFCE3cfCrERiFnJUVTzGErhZm9RmsTtzDJUb` (name "Tether USD", symbol USDT, same as our impostor): no coingecko_coin_id, not verified, gt_score 42, **93 holders, top 10 hold 98%**, pools created 2025-10-11, and it trades near $1.00 (so price alone proves nothing). Best candidate for the labeled sample report.
  - Search for "USDT"/"Tether" on Solana returns 33 non-canonical tokens using the name or symbol.
  - Unknown mint (our devnet payer address): HTTP 404 "Not found", which the app should show as "Not tracked by CoinGecko: treat as a warning".

## Progress log

- 2026-12-11: plan saved; machine check started.
- 2026-12-11, machine check results (Acer Aspire A315-58, i7-1165G7, 16 GB RAM):
  - OK: Node 24.18.0, npm 11.16.0, git 2.56.0, GitHub CLI, Windows long paths already on, virtualization working (a hypervisor is running).
  - Missing: JDK 17, Android Studio + SDK + adb + emulator, ANDROID_HOME, Windows Hypervisor Platform (off), Solana Mobile and CoinGecko skills, CoinGecko MCP servers.
  - Watch: only 27.1 GB free on C:. Aim for about 40 GB before installing the SDK and emulator.
  - **Next:** after the skills and MCP servers are installed and the conversation is restarted, verify them, then do one install at a time: free disk space, Windows Hypervisor Platform (needs a reboot), JDK 17, Android Studio, ANDROID_HOME and PATH.
- 2026-12-12, session 2 (Phase A partial, C, E partial, H):
  - Machine: Node 24.18, npm 11.16, git 2.56, gh logged in. Bundled JDK is OpenJDK 25.0.4 (fine for Gradle 9.3+ and AGP 9.2.1). Emulator 37.3.10 with WHPX acceleration usable. adb 37.0.3. Platforms 36.1 and 37.0, build-tools 36.0.0. 33 GB free on C:.
  - Set at user level: JAVA_HOME (Android Studio jbr), ANDROID_HOME, and PATH entries %JAVA_HOME%\bin, platform-tools, emulator, cmdline-tools\latest\bin (PATH kept as an expandable string).
  - Not done yet: the SDK has no cmdline-tools folder, so sdkmanager and avdmanager are missing. The CoinGecko MCP needs sign-in (/mcp) and coingecko-docs is not configured.
  - Scaffolded app/ from expo-kit-minimal (Expo SDK 58, RN 0.88, @solana/kit 8.6, Seeker Connect RN 0.2.0). Renamed to Testigo, package com.estebananez.testigo, devnet only, RPC and proxy URL configurable through EXPO_PUBLIC_*.
  - Fix: the template's tests failed with "Reentrant preset" (vitest-native 0.9.0 transforming React Native 0.88's own Babel preset). Upgraded vitest-native to 0.16.1. Excluded scripts/reset-project.test.ts (needs Windows symlinks). App: 45 tests pass, tsc clean.
  - Dev screen written (hidden: hold the home title for 3 s): Seeker Connect connect, SIWS, sign message with local ed25519 verification, airdrop with rate limit fallback, devnet memo transaction, explorer links, disconnect, CoinGecko panel. Not yet run on a device.
  - Proxy: Hono 5 + zod 4 + TypeScript 7 on Node 24, /health /rate /history /tickers, 60 s memory cache plus CDN Cache-Control, clean JSON errors, supported vs check cached daily. 32 tests pass. Local smoke test without a key OK.
  - Finding: BOB is not a CoinGecko vs currency (ARS is). USDT/ARS tickers are many pages deep, so the proxy pages per exchange with exchange_ids.
  - Repo: git init, .gitignore, .gitattributes, pre-commit secret guard (tested against fake secrets), local contributor notes, README skeleton, CI workflow, public repo created and pushed.
- 2026-12-13, overnight session (autonomous; manual items in docs/WAITING_FOR_ESTEBAN.md):
  - Contributor rule: commit-msg hook rejects co-author and tool attribution lines; all commits by Esteban Anez with the GitHub noreply email.
  - Installed cmdline-tools (checksum verified), system image android-36 google_apis x86_64, build-tools 37.0.0, CMake 3.31.6. Created and booted testigo_pixel; Fake Wallet 2.3.0 installed.
  - Devnet: demo payer created (secret only in proxy/.env); public faucet returns HTTP 410, so funding waits for Esteban (WAITING 1 and 2). Phase G scripts written and typechecked; impostor mint and transfer spikes not run (payer has no SOL).
  - Proxy live with the paid key on 127.0.0.1:8787: /rate, /history (721 hourly points), /tickers (ARS: Binance + Bitso). Vercel deploy waits for Esteban (WAITING 3).
  - First Android build failed on a Windows path length limit in reanimated's ninja step. Fixed by pointing Gradle at SDK CMake 3.31.6 (ninja 1.12.1, long path aware) via android/local.properties. Build passes in about 13 minutes.
  - M1/M2 logic: offer parser (38 real-world strings), fair band, verdict, view model, formatting and i18n tests. 158 app tests pass; tsc and eslint clean; lint added to CI.
  - M1 UI on the emulator with live data: Today (fair range, CoinGecko price, 24 h change, premium line, updated-ago, 30-day chart, exchange evidence, attribution on each card), Check a deal (paste, examples, editable fields, verdict, totals, gap, scam warning, witness placeholder), ES/EN toggle. Evidence in docs/evidence/m1-*.png.
  - Share intake verified: Testigo is in the Android share sheet and a shared offer opens Check a deal filled in (docs/evidence/m2-*.png). Note: adding a config plugin needs `npx expo prebuild -p android`, which deletes android/local.properties; re-add sdk.dir and cmake.dir after it.
  - Phase D on the emulator: everything except the memo transaction (no SOL). Found and fixed a native crash: SeekerConnectButton (a Compose view) crashed with "Cannot locate windowRecomposer" on a pushed stack screen; it now mounts after layout (components/safe-seeker-connect-button.tsx).
  - Offline and stale states verified with the emulator's network off; all three verdicts verified (fair, expensive, too good) in both languages.
  - Release signing: keystore in %USERPROFILE%\.testigo-keys (WAITING 6 to back it up), applied by app/plugins/with-release-signing.js.
  - Phase F: signed release APK built locally (`gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64`, 42 min cold, 3.5 min after a JS-only change), 81.4 MB, signed with the Testigo key. Dev build uninstalled, release installed: wallet connect and sign message work; live data waits for Vercel (honest error shown). APK not committed or published.
  - Final report: docs/OVERNIGHT_REPORT.md.
  - **Next session:** do WAITING 1 to 3 first if done (fund payer, run `scripts/send-sol.ts --to i7uUM5uehqFjVdjmmyWHnrcfQ1msbgzrz1fswB2dBYa --sol 0.2`, memo test, impostor mint, set DEFAULT_PROXY_URL if Vercel URL differs, rebuild release). Then Milestone 3 (witness) and a custom app icon.
- 2026-12-13, Milestone 3 session (Witness, judge mode, Receipt, release prep):
  - WAITING check: the demo payer still has 0 SOL and no USDC; testigo-proxy.vercel.app returns DEPLOYMENT_NOT_FOUND (no Vercel project yet); the devnet airdrop still returns 410. Everything on-chain that needs funds is written and unit-tested, not run.
  - Repo cleanup: CLAUDE.md untracked and gitignored (kept locally); PLAN rules reworded without tool names. Release builds use https://testigo-proxy.vercel.app only (`utils/proxy-url.ts`); 10.0.2.2 is debug-only.
  - Judge mode backend in the proxy: /demo/info, /demo/fund, /demo/pay (real, fake, short), /demo/cosign, plus /token-report (CoinGecko /coins/{id} and onchain token info and pools). Guards: devnet genesis check, 50-token and 0.02 SOL caps, one funding per wallet, per-IP and per-wallet limits, strict zod, secret never logged. 64 proxy tests.
  - App: Witness tab and payment request screen (View-drawn QR, verified to decode to the full Solana Pay URL), backoff watcher with a 15-minute expiry, verdict views (real, short, fake with the impostor report, nothing, failed), verify-a-signature, judge banner and auto-fund, judge pay panel, Receipt screen (canonical JSON, SHA-256, signMessage, demo cosign, memo anchor, share). Check a deal leads into Witness when the reader receives dollars. 199 app tests.
  - Verified on the emulator (debug build, local proxy): Witness tab, QR screen, judge panel, over-cap warning, plain-language payer-empty and rate-limit errors, verify-signature against a real devnet transaction ("Nothing reached you", finalized), Check a deal → Witness, Spanish and English. Evidence: docs/evidence/m3-*.png.
  - Fixes from the screenshots: route clash between the Witness tab and the request screen (renamed to /witness-request), raw error codes in the banner, a "stands in for USDT on devnet" line under the token name, neutral demo error texts, developer screen restricted to debug builds.
  - Release prep: README rewritten (verified claims only, "Judge in 60 seconds" marked not available yet), dApp Store listing drafted (docs/dapp-store/listing.md, icon, feature graphic, 4 screenshots), demo script (docs/DEMO_SCRIPT.md). Release APK against Vercel, clean-install smoke test, GitHub release draft: not done (blocked on Vercel and funds).
  - `uiautomator dump` fails on the request screen ("could not get idle state") because the countdown re-renders every second; drive that screen by coordinates and screenshots.
  - **Next session:** once the payer is funded and Vercel is deployed (WAITING 1 to 4): run create-impostor-mint, set DEMO_IMPOSTOR_MINT, run the three judge verdicts and the Receipt on the emulator, time the judge path, build the release APK, smoke test on a wiped emulator, retake store screenshots on release, draft GitHub release v1.0.0.
- 2026-12-13, release session (payer funded, Vercel live):
  - Live check: payer 10 SOL and 20 USDC (Circle faucet). Vercel build fixed (typeRoots, entry renamed to create-app.ts, index.ts imports hono); production /health and all data routes 200.
  - Impostor mint H3Jtr6FCnQCrMKqAKJTSK4YWTSLk757i2Co42LSEZyec created and committed in proxy config; judge amount defaults to 5 (9 USDC per full judge run).
  - Live runs (debug, then release): Real, Fake with the impostor report, Short, auto-fund, Receipt with both signatures, memo anchored and finalized (hash checked on chain), share. Fixes: memo confirmation retries and Check again, plain receipt network errors, compact USD by hand (Hermes).
  - Release APK built against https://testigo-proxy.vercel.app (81.5 MB, CN=Testigo). Clean-install smoke test on a wiped emulator: Today 15 s, Check 36 s, connected and funded 87 s, each verdict under 15 s after the tap, Receipt about 1 min. Evidence m3-release-*.png; store screenshots retaken on release.
  - README: "Judge in 60 seconds" renamed "Judge it in a few minutes" with the measured times; verdicts, auto-fund, Receipt and hosted proxy moved to Built. 203 app tests, 64 proxy tests.
  - GitHub release v1.0.0 drafted (not published). Payer left with 9.95 SOL and 10.1 USDC.
  - **Next:** Esteban tops up USDC and publishes the release (WAITING 1 and 3). Optional: .skr names, Seeker Genesis Token badge, test on a real Seeker.
- 2026-12-14, design pass (logo, app icon, splash and store banner excluded; release APK and store screenshots not redone):
  - Judge amount lowered to 1 USDC (0.8 short, 1.8 per full run); README costs updated.
  - Design tokens for light and dark in `app/constants/theme.ts` (no hex elsewhere), following the device theme; Inter and JetBrains Mono embedded with the expo-font plugin; lucide icons; status = color + shape + word; verdict blocks with a "Why?" row, 200 ms entrance (skipped under reduce motion) and haptics; rate card with the fair band as a bar and the offer marked; Witness deep screen with white QR tile, four-step live status, keep-awake, judge simulators in a sheet; address pattern with the expected/received comparison; Spanish copy rewritten in neutral forms.
  - Checked on the debug build (emulator), ES and EN, light and dark: Today, Check a deal (fair, too good), Witness tab, QR screen, judge sheet, Real, Fake (with the address comparison) and Short verdicts, Receipt with both signatures and the memo anchored. 200% font scale: amounts grow and wrap, none shrink.
  - Debug builds need `cmake.dir` (CMake 3.31.6) back in `app/android/local.properties` after a prebuild.
  - 211 app tests. Payer left with 7.3 devnet USDC.
  - **Next:** logo, app icon, splash and store banner from Esteban's SVGs, then rebuild the release APK and retake the store screenshots.
- 2026-12-14, brand kit v1.1 and overnight judge-proofing (release v1.1.0, versionCode 2):
  - Brand kit in the app (icons, splash, HalvesMark states, illustrations, ribbon); evidence in `docs/evidence/brand/`.
  - Wallet handoffs: cause of "Connection lost" found (Android froze Testigo as a cached app while the wallet was open, killing the MWA socket). Fixed with a short foreground service per wallet call (`app/modules/wallet-handoff`), one automatic retry, a fresh `confirmed` blockhash for the memo, and "Try again" that keeps the deal. Verified: connect after 30 s and 84 s, signMessage after 30 s on Home and with the screen locked, release build connect and signMessage after 30 s. Limit: the memo expires about 35 s after it is built, so two 30 s waits end in "Try again" (verified on release; the retry then landed).
  - Payment request layout: status text clear of the mark and the gesture bar, steps stack vertically at large font or narrow width; checked at 1080×2400 and at 360×640 dp with font scale 2.0, EN and ES.
  - Speed: the Today requests start at app launch and time out after 8 s. Cold start to live prices measured 4.2 to 8.7 s on both the old and the new release, so the change did not move the number on this emulator; the 29 s seen earlier counted the install. Clean install to live prices: 9 s.
  - Judge mode: `/health` and `/demo/info` report payer SOL, USDC and `low`; devnet RPC fallback to `devnet.rpcpool.com` in proxy and app; 40 parallel requests 200 on the local proxy; `docs/JUDGE_MODE_OPS.md`. The hosted proxy still runs the previous version (deploy not run; WAITING 1).
  - Clean-install run on the release APK (Spanish): Real dollars 4.6 s, Short amount 5.2 s, Fake token under 10 s after the tap, Receipt signed, cosigned and anchored (memo finalized, hash matches). Video clips and stills in `docs/video-clips/` (gitignored); seven store screenshots in story order.
  - README top rewritten for judges; `docs/SUBMISSION.md`; 229 app tests, 73 proxy tests. Payer left with 9.85 SOL and 1.9 devnet USDC (low).
  - Not done: `.skr` names (skipped: items 1 to 7 not all green).
  - **Next:** WAITING 1 to 3 (deploy the proxy, top up USDC, publish v1.1.0), then the demo video.
- 2026-12-14, slow approvals of the receipt memo (release v1.1.1, versionCode 3):
  - Esteban deployed the proxy, published v1.1.0 and topped up the payer (21.9 USDC).
  - Cause: both Fake Wallet prompts belonged to its sign-and-send (sign, then choose how to submit); authorization was already silent in the same session. Testigo now asks for the signature only and submits the memo itself: one prompt. An expired memo is rebuilt and signed once more automatically (`app/utils/fresh-transaction.ts`).
  - Verified on the release APK: connect after 60 s; signMessage after 45 s; memo after 30 s (one prompt), 60 s then 30 s (anchored by the automatic second attempt), 50 s with a detour to Home (anchored by the second attempt), 60 s then 60 s ("Try again", which then anchored). Each anchored receipt left exactly one finalized memo.
  - Clean install (Testigo and Fake Wallet reinstalled): live prices 9.3 s, Real dollars 4.7 s, Short amount 4.7 s, Fake token 5.3 s, memo about 15 s after the tap. 241 app tests. 2.8 USDC spent; payer left with 19.1.
  - **Next:** publish the v1.1.1 draft, record the demo video.
- 2026-12-14, raising the score against the track rubric (release v1.2.0, versionCode 4):
  - Demo clips recorded on the published v1.1.1 APK, in English, with visible touches: ten clips, 14 verdict stills and `CLIPS.md` in `docs/video-clips/v2/` (gitignored). The release build has no Sign In With Solana and no Judge mode switch, so c01 shows connect only and c04 shows the Judge mode banner.
  - README audit: added the one-line build window, the demo video placeholder and links to the remaining screenshots. In the app, the CoinGecko credit on Check a deal moved from inside Why? to right under the verdict.
  - Your deals: verdicts and receipts kept on the phone, with Clear all; Android backup turned off.
  - Seeker Genesis Token: `GET /sgt/:address` deployed, and a line under Why?. Checked live against two mainnet holder wallets (yes) and the demo payer (no). Not tested on a real Seeker, and the "holds" line was not seen in the app.
  - dApp Store pack: `docs/PRIVACY.md`, `docs/dapp-store/SUBMIT.md`, listing corrected (short description cut to 47 characters). No `config.yaml`: the current CLI does not read one.
  - Clean install run on the signed v1.2.0 APK (Testigo and Fake Wallet reinstalled): Today, share from Messages, connect, Fake token, Short amount, Real dollars, receipt signed, cosigned and anchored (finalized, hash matches), Your deals after a restart, Clear all, Spanish. 254 app tests, 82 proxy tests. Payer left with 13.7 USDC.
  - **Next:** publish the v1.2.0 draft, cut the video, submit.
- 2026-12-15, fresh judge audit of v1.2.0 (docs only):
  - New clone, APK from releases/latest (SHA-256 matches the notes), wiped emulator, README steps followed in order: all verdicts, the anchored receipt and Your deals pass. 1.8 USDC spent; payer left with 11.9.
  - Fixed in the docs: the honest buyer now comes last, because **New request** discards the screen the receipt starts from; Fake Wallet's "Verification failed" explained; the GeckoTerminal score (fetched, never shown) and Sign in with Solana (debug builds only) no longer claimed.
  - No key or keypair in the APK or in the git history. All links answer 200.
  - Clip `c11-your-deals.mp4` recorded on v1.2.0.
- 2026-12-15, more CoinGecko data (release v1.2.1, versionCode 5):
  - BOB and UYU added after checking CoinGecko's USDT price against the local rate: 12.01 BOB against the Banco Central de Bolivia's 11.87 (+1.2%), and 41.49 UYU against about 41.5 interbank. No exchange reports a USDT pair in either, so the range comes from the global price alone and the app says so.
  - Dollar peg check: a warning on Today and Check a deal when USDT or USDC is more than 1% away from $1, and "On its $1 peg" otherwise. The warning was seen with a simulated $0.97 price only.
  - Not added: mint authority, freeze authority and honeypot lines in the impostor report. CoinGecko returns nothing useful for the lookalike sample, and "yes" for the real USDT.
  - Proxy deployed; every live route checked.
  - Clean install run on the signed v1.2.1 APK (wiped emulator): Today in ARS and BOB, the example offer, "Vendo 100 usdt a 12,5" (Expensive, 4% above), Fake token, Short amount, Real dollars, receipt signed, cosigned and anchored (finalized, hash matches), Your deals. 276 app tests, 85 proxy tests. 1.8 USDC spent; payer left with 10.1.
  - **Next:** publish the v1.2.1 draft, cut the video, submit.
