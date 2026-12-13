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

1. **No devnet funds yet.** The public faucet is closed, so every on-chain step (memo, impostor token, witness, judge mode) depends on Esteban funding the payer by hand. Milestone 3 is the core of the pitch.
2. **Vercel not deployed.** Until it is, an installed APK has no live data (release builds block cleartext to the local proxy), so the "Judge in 60 seconds" path cannot start.
3. **Build fragility on Windows.** Each native build takes 10 to 15 minutes, `expo prebuild` removes `local.properties` (the CMake fix must be re-added), and RN 0.88.0 vs Expo's 0.88.1 forces source builds. A clean machine needs the README setup note.
