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

Use the Solana Mobile agent skills and the CoinGecko skills and MCP servers for every Solana Mobile and CoinGecko decision, instead of guessing APIs.

```powershell
npx skills add solana-mobile/solana-mobile-skills -g -y
npx skills add coingecko/skills -g -y
claude mcp add --transport http coingecko https://mcp.pro-api.coingecko.com/mcp
claude mcp add --transport http coingecko-docs https://docs.coingecko.com/mcp
```

## Rules for the whole project

- Commits: Esteban is the only contributor. No "Co-Authored-By", no "Generated with Claude Code", no session links in commits, PR descriptions or code comments.
- Small, frequent commits with clear messages.
- Ask before deleting files or installing anything globally.
- If a step takes more than about 20 minutes to unblock, say so and suggest the fastest workaround.
- Never ask for the API key in chat; Esteban pastes it into `/proxy/.env` himself.

## Milestone 0: feasibility (no app features yet)

Status: `[ ]` to do, `[~]` partly works, `[x]` works, `[!]` failed

- [~] **1. Check the machine:** (2026-12-12: everything except sdkmanager/avdmanager, which need the SDK Command-line Tools) Node LTS, npm, git, JDK 17, Android Studio (SDK, Platform Tools, Emulator, Google APIs x86_64 image), ANDROID_HOME and PATH, hardware acceleration, long paths if needed.
- [ ] **2. Emulator and Fake Wallet:** create and start a Pixel class emulator; install Fake Wallet (Solana Mobile CLI if supported, otherwise the APK from github.com/solana-mobile/mobile-wallet-adapter/releases with `adb install`); open it once so it creates its key.
- [~] **3. Scaffold and run:** (scaffolded; first Android build pending the emulator) app name `testigo`, package `com.estebananez.testigo`, devnet; development build running on the emulator.
- [ ] **4. Prove the wallet flow on devnet:** temporary test screen: connect with Fake Wallet, sign a message, sign and send a devnet memo transaction (airdrop first if needed). Show address, message signature, transaction signature and a devnet explorer link.
- [~] **5. CoinGecko proxy:** (built and tested locally without a key; live key, Vercel and device display pending) `/proxy` (Node + TypeScript + Hono, deployable to Vercel later), reads `COINGECKO_API_KEY` from `/proxy/.env`, 60 second cache. The emulator reaches the PC at 10.0.2.2. Show the three results on the test screen with "Data by CoinGecko API".
  - `GET /rate?vs=ars`: USDT and USDC price (`/simple/price`)
  - `GET /history?vs=ars&days=30`: USDT price history (`/coins/tether/market_chart`)
  - `GET /tickers?coin=tether&vs=ars`: non-stale tickers whose target is ARS, with exchange name, price, volume and trust score, plus the median (`/coins/{id}/tickers`)
- [ ] **6. Plan judge mode (don't build):** write the Milestone 3 notes below.
- [x] **7. Repo hygiene:** (pushed to github.com/EstebanAnez/testigo on 2026-12-12) `git init`, `.gitignore` (node_modules, every .env, Android build outputs, keystores), README skeleton, first commit, public repo `EstebanAnez/testigo`, push. README sections: "What is Testigo", "Judge in 60 seconds", "How CoinGecko API is used", "How Solana Mobile is used", "Setup", "Built during the hackathon (from Dec 1, 2026)", "Not built yet".

At the end of Milestone 0: stop and give a checklist (works / partly works / failed), what's left, and anything to do by hand.

## Milestone 3 notes: judge mode

To be written in Milestone 0, step 6: funded devnet payer wallet, devnet USDC (Circle faucet), devnet fake "Tether USD" test mint, and the payer key in the proxy `.env` (devnet only).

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
  - Repo: git init, .gitignore, .gitattributes, pre-commit secret guard (tested against fake secrets), CLAUDE.md, README skeleton, CI workflow, public repo created and pushed.
