# Milestone 3 report: 2026-12-13

## Update, same day: release session

The payer was funded (10 SOL, 20 USDC from the Circle faucet) and the proxy is live on Vercel, so everything that was blocked below has now run:

- **Impostor mint** created: `H3Jtr6FCnQCrMKqAKJTSK4YWTSLk757i2Co42LSEZyec` (Token-2022 "Tether USD", worthless), committed in `proxy/src/demo/config.ts` and served by production `/demo/info`.
- **Judge amount** defaults to 5 USDC, so one full judge run (honest 5 + short 4) costs 9 devnet USDC.
- **Release APK** (`assembleRelease`, arm64-v8a and x86_64, 81.5 MB) signed `CN=Testigo`, bundle points at `https://testigo-proxy.vercel.app` and has no `10.0.2.2`.
- **Clean-install smoke test** on a wiped emulator with Fake Wallet, release APK, hosted proxy: Today live at 15 s, Check a deal verdict at 36 s, wallet connected and auto-funded at 87 s; then *Real dollars ✓*, *Short amount ⚠️* (5 expected, 4 received) and *Fake token ⛔* with the full impostor report, each under 15 s after the tap; Receipt with both signatures verified, memo anchored and finalized on devnet (hash checked against the screen), share sheet. Evidence: `m3-release-*.png`.
- **Fixes from the live runs:** memo confirmation now retries through network blips and offers **Check again**; receipt network errors are plain; market cap shows `$171.8B` instead of the full number (Hermes ignores compact notation).
- **Store screenshots** retaken on the release build. **GitHub release** `v1.0.0` drafted, not published.

The table below is the state before this update.

Milestone 3 session: Witness, judge mode, Receipt and release prep. Checked on the `testigo_pixel` emulator (debug build, local proxy on port 8787) or by the test suites. Screenshots are in [`docs/evidence/`](evidence) (`m3-*`). Manual steps are in [`docs/WAITING_FOR_ESTEBAN.md`](WAITING_FOR_ESTEBAN.md).

## In one paragraph

All Milestone 3 code is written, tested and committed. On the emulator, a judge can see the Witness flow up to the moment of payment: connect, enter an amount, show a valid Solana Pay QR, watch the chain, press the three judge buttons and verify a pasted signature, in English or Spanish. The last step is still blocked by two things only Esteban can do:

- **Devnet funds:** the demo payer still has 0 SOL and no USDC, so the judge buttons answer "The demo wallet is out of devnet funds".
- **Vercel deploy:** the proxy project does not exist yet, so a release APK has no backend.

Until both are done, the three live verdicts, auto-funding, the Receipt, the release APK and the clean-install smoke test cannot run.

## Start-of-session checks

| Check | Result |
| --- | --- |
| Payer balance | 0 SOL, no USDC token account, no transactions (rechecked mid-session: still 0) |
| Vercel `/health` | `testigo-proxy.vercel.app` returns DEPLOYMENT_NOT_FOUND; `vercel project ls` shows no `testigo-proxy` |
| Local proxy `/health` | `keyConfigured: true`, `demoConfigured: true` |
| Duplicate proxy | stopped; one proxy on port 8787 |

## Priorities

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Judge mode backend: /demo/fund, /demo/pay (real, fake, short), /demo/cosign | partly works: guards verified by 64 proxy tests and live (`invalid_body`, `payer_empty`); no real send yet (no funds, no impostor mint) | `proxy/test/demo.test.ts` |
| 2 | Witness: Solana Pay request, full-screen QR, backoff watcher, expiry, verify signature | works up to payment | `m3-witness-tab-en.png`, `m3-qr-en.png` (QR decoded back to the full `solana:` URL), `m3-verify-signature-en.png` (real devnet transaction, "Nothing reached you", finalized) |
| 2 | Witness result screens: Real ✓, Fake ⛔, Short ⚠️ | partly works: classification unit-tested against a real devnet transfer; not seen live | `witness-chain.test.ts`, `witness-core.test.ts` |
| 3 | Impostor report: CoinGecko verified data next to the received mint, "not tracked" flag, labeled mainnet lookalike sample | partly works: `/token-report` verified live; the card not yet seen on device (it needs a fake payment) | curl of `/token-report` |
| 4 | In-app judge mode: banner, three buttons, over-cap guard, auto-fund on connect | partly works: UI and errors verified; fund and pay blocked on funds; timed 2-minute run not possible | `m3-judge-panel-en.png`, `m3-judge-panel-es.png` |
| 5 | Receipt: canonical JSON, SHA-256, signMessage, demo cosign, memo anchor, share | partly works: code and 7 unit tests; screen unreachable without a Real ✓ verdict | `receipt-core.test.ts` |
| 6 | Polish: screenshots of new screens, es/en, dev screen hidden | works | `m3-*-es.png`; dev screen now debug-only |
| 7 | .skr names and Seeker Genesis Token badge | not built (time went to 1–6; stated in README) | |
| 8 | Release APK against Vercel, clean-install smoke test, GitHub release draft | failed (blocked: Vercel not deployed, payer not funded) | WAITING 1–4 |
| 8 | README | works | only verified claims; "Judge in 60 seconds" marked not available yet |
| 8 | dApp Store readiness | partly works: listing, icon, feature graphic, 4 screenshots; CLI has no dry run and needs a publisher keypair and API key | `docs/dapp-store/listing.md` |
| 8 | Demo video script | works | `docs/DEMO_SCRIPT.md` |

## Bugs found on the emulator and fixed

- **Route clash:** the Witness tab and the request screen were both `/witness`. The request screen is now `/witness-request`.
- **Raw error code in the auto-fund banner:** replaced by plain-language text in both languages.
- **USDT shown as "USDC":** a USDT deal showed "1000 USDC" on devnet (the stand-in token). A line under the token name now says "Stands in for USDT on devnet".
- **Wrong rate-limit text:** funding showed "Too many simulated payments". The texts now fit both funding and payments.
- **Dev screen in release:** it was reachable in release builds and is now debug-only.

## Waiting for Esteban (in order)

1. **Devnet SOL** for the payer `3ZPc…3bBy` from faucet.solana.com.
2. **Devnet USDC** for the payer from faucet.circle.com.
3. After 1, run `scripts/create-impostor-mint.ts` (or ask me to) and put the mint in `DEMO_IMPOSTOR_MINT`.
4. **Vercel:** create the `testigo-proxy` project, set `COINGECKO_API_KEY`, `DEMO_PAYER_SECRET` and `DEMO_IMPOSTOR_MINT`, and deploy.
5. Then I can run the remaining steps:
   - the three verdicts and the Receipt on the emulator;
   - the timed judge run;
   - the release APK build;
   - the wiped-emulator smoke test;
   - new store screenshots;
   - `gh release create v1.0.0 --draft`.
6. **Optional:** dApp Store publisher keypair, portal registration (about 0.2 mainnet SOL) and API key.

## Decisions (details in `docs/DECISIONS.md`)

- **Judge guards:** refuse unless the RPC genesis hash is devnet. Hard caps of 50 tokens and 0.02 SOL. Limits in memory per IP and per wallet, with no database.
- **Impostor report:** `/coins/{id}` for the real token, onchain token info for the received mint (404 = not tracked), and a real mainnet lookalike as a labeled sample.
- **Devnet "real dollars":** devnet has no real USDT, so Circle devnet USDC stands in for both, and the UI says so.
- **QR code:** drawn with Views from the `qr` package already in the dependency tree, so no new native or SVG library.
- **Receipt:** canonical JSON with sorted keys, SHA-256, signMessage, demo counterparty labeled, and the hash anchored in a memo.
- **Release builds:** they use only the hosted https proxy.

## Top risks

1. **Funds and Vercel arrive late.** The core demo (three verdicts, Receipt) has never run against the chain. The first funded run may surface bugs. Plan about 2 hours after both are in place for the end-to-end run, release build (about 4 to 40 minutes) and smoke test.
2. **In-memory limits on Vercel.** Rate limits and "funded once" reset when a serverless instance restarts. The caps bound the cost (0.02 SOL and 50 test tokens per request), but a determined user could drain the payer faster than the limits suggest. Watch the payer balance during judging.
3. **Disk space.** One debug build hit ENOSPC. About 11 GB is free; a release build for two ABIs needs several GB.

---

# Overnight report: 2026-12-13

Autonomous session while Esteban slept. Everything below was checked on the `testigo_pixel` emulator (Pixel 8 profile, Android 16) or by the test suite; screenshots are in [`docs/evidence/`](evidence). Manual steps are in [`docs/WAITING_FOR_ESTEBAN.md`](WAITING_FOR_ESTEBAN.md).

## The app as a judge would see it today

Testigo opens on a clear "fair dollar rate" screen for ARS (or BRL, MXN, CLP, EUR) built from live CoinGecko data, with the local exchanges shown as evidence, and a "Check a deal" tab that reads a pasted or shared WhatsApp-style offer and calls it Fair, Expensive or Too good to be true, in Spanish or English. The witness, receipt and judge-mode features are not built yet, and live data in an installed APK needs the hosted proxy (Vercel), which is waiting on Esteban's login.

## Phases and milestone items

| Item | Status | Evidence |
| --- | --- | --- |
| Contributor rule: only Esteban in commits; commit-msg hook rejects co-author and tool attribution lines | works | hook tested with 6 forbidden patterns; `git log` shows only Esteban Anez |
| B. Emulator `testigo_pixel` + Fake Wallet 2.3.0 | works | `m0-fakewallet-first-open.png`, `m0-fakewallet-authorize.png` |
| C. First Android build | works (after a fix) | path-length fix: SDK CMake 3.31.6, see DECISIONS |
| D. Connect (Seeker Connect, falls back to Fake Wallet) | works | `m0-dev-siws-sign-verified.png` |
| D. Sign in with Solana, verified locally | works | `m0-dev-siws-sign-verified.png` |
| D. Sign message + ed25519 verify | works | `m0-dev-siws-sign-verified.png` |
| D. Airdrop with faucet fallback | works (faucet is closed, fallback shown) | `m0-dev-airdrop-fallback.png` |
| D. Devnet memo transaction | failed (blocked: 0 SOL, public faucet closed) | WAITING 1 |
| D. Kill/reopen keeps authorization; disconnect/reconnect | works | `m0-dev-after-restart.png`, `m0-dev-disconnected.png` |
| E. Proxy live with paid key: /rate, /history, /tickers on the device | works (local proxy) | `m0-dev-screen-proxy-data.png` |
| E. Proxy on Vercel | not done (needs Esteban's login) | WAITING 3 |
| F. Signed release APK (arm64-v8a + x86_64, 81.4 MB, signed `CN=Testigo, O=Esteban Anez`, cert SHA-256 `15d9ce0d…6e1c3b`) | works | built locally, not published; dev build uninstalled, release installed |
| F. Release smoke test: wallet connect + sign message | works | `m0-release-wallet-sign.png` |
| F. Release smoke test: live data | partly works (blocked: Vercel not deployed; app shows an honest error and Retry) | `m0-release-today-no-proxy.png`; a misleading "No price for ARS" was found and fixed (`m0-release-misleading-404-before-fix.png`) |
| G. Demo payer created (secret only in `proxy/.env`) | works | address `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy` |
| G. Fund payer, impostor mint, referenced transfer spikes | not run (no SOL / USDC) | scripts written and typechecked; WAITING 1 and 2 |
| I. Milestones 1–2 task list | works | `docs/PLAN.md` |
| M1 Today: fair range, CoinGecko price, 24 h change, premium, chart, exchange evidence, updated-ago, attribution | works | `m1-today-ars-en.png`, `m1-today-chart-evidence-en.png`, `m1-today-brl-es.png` |
| M1 Today: loading, offline, stale, error, empty states | works (offline and stale seen on device; error/empty by code and tests) | `m1-today-offline-es.png`, `m1-today-stale-es.png` |
| M1 Check a deal: parse, edit fields, verdict, totals, gap | works | `m1-check-fair-en.png`, `m1-check-expensive-en.png`, `m1-check-too-good-es.png` |
| M1 Too good: scam warning + "Witness this deal" placeholder | works | `m1-check-scam-warning-es.png`, `m1-witness-placeholder-es.png` |
| M2 Share intake from Android's share sheet | works (adb SEND intent) | `m2-share-sheet.png`, `m2-share-intake-es.png` |
| M2 es/en following the device, manual toggle remembered | works | toggle survives restart (seen on device) |
| Quality: strict TS, no `any`, pure parser/verdict, ≥30 real-world strings | works | 38 real offers; 161 app tests, 32 proxy tests; CI runs typecheck, lint, tests |
| README lists only verified features | works | README "Built during the hackathon" |

## Waiting for Esteban (in order)

1. Devnet SOL for the demo payer from faucet.solana.com (unblocks the memo test, impostor mint, judge mode).
2. Devnet USDC from Circle's faucet for the payer.
3. Vercel login, link, env var and deploy for the proxy (unblocks live data in the release APK).
4. Fully quit VS Code once (PATH cosmetic).
5. Optional: remove the unused Android 37 Play Store image to free disk space.
6. Back up `%USERPROFILE%\.testigo-keys` (release keystore and its passwords).

## Decisions (details in `docs/DECISIONS.md`)

- Fair range spans the CoinGecko anchor and the local exchanges, widened when fewer than 3 report (local exchanges trade about 8% above the anchor in ARS; a band centred on the anchor would call the real Binance price "Expensive").
- SDK CMake 3.31.6 for native builds: its ninja handles Windows long paths; no repo move or system change.
- No new UI libraries: tabs from expo-router, chart drawn with Views, language from `Intl`. The fair band was removed from the chart after the first screenshot because it flattened the line.
- `expo-sharing` (official, SDK 58) for share intake.
- Solana Pay subset written in-house instead of `@solana/pay` (browser QR dependency, no "fake token" verdict).
- Token-2022 metadata for the devnet impostor token.
- Release key outside the repo, applied by a config plugin so prebuild cannot drop it.

## Bugs found and fixed on the device

- Native crash opening the developer screen: Seeker Connect's Compose button measured before attached ("Cannot locate windowRecomposer"). Now mounted after layout.
- Network failures showed "error (unknown)" instead of "offline". Fixed and tested.
- Language toggle overflowed the header; a 0.0% change showed in red. Fixed.
- Release build said "No price for ARS" when the hosted proxy URL returned Vercel's 404. Only the proxy's own `not_found` now means "no price"; anything else is an error with Retry.

## Top 3 risks

1. **Demo payer USDC runs out.** After the smoke test the payer has 10.1 devnet USDC, enough for one more full judge run. The Circle faucet gives 20 USDC per request every 2 hours; top it up before judging starts.
2. **Hosted proxy is a single point of failure.** Release builds depend on `testigo-proxy.vercel.app` for prices and judge mode; if it is down, Today shows an error with Retry.
3. **Build fragility on Windows.** Each native build takes 10 to 15 minutes, `expo prebuild` removes `local.properties` (the CMake fix must be re-added), and RN 0.88.0 vs Expo's 0.88.1 forces source builds. A clean machine needs the README setup note.
