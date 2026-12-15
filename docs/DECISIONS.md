# Decisions

One entry per decision: what was decided, the options considered, and why. Newest last.

## 2026-12-12: Template `expo-kit-minimal`

- **Decision:** scaffold `app/` with `npx solana-mobile@latest create app --template expo-kit-minimal --skip-git --pm npm`.
- **Options:** `expo-kit-wallet` (the CLI skill's general default; Kit + MWA actions + Uniwind), `expo-kit-minimal`, `expo-kit-uniwind`, `sample-expo-kit-privy`, the legacy `expo-web3js-*` family, `kotlin-compose-minimal`.
- **Why:** the `seeker-connect` skill states that `expo-kit-minimal` is the Expo template that ships Seeker Connect wired up (`@solana-mobile/seeker-connect-react-native` 0.2.0, a React Query backed provider, `@solana/kit` transactions, the native Seeker button). The track requires Seeker Connect with MWA fallback, and the template's own e2e test drives Fake Wallet through the same Seeker button, which proves the emulator fallback. `kotlin-compose-minimal` also has Seeker Connect but is not Expo. Stack as scaffolded: Expo SDK 58, React Native 0.88, @solana/kit 8, expo-router, React Query 5, plain `StyleSheet` styling.

## 2026-12-12: Keep Android Studio's bundled JDK 25

- **Decision:** `JAVA_HOME` = `C:\Program Files\Android\Android Studio\jbr` (OpenJDK 25.0.4).
- **Options:** bundled JDK 25; Microsoft OpenJDK 17 through winget.
- **Why:** the template's React Native 0.88 uses Android Gradle Plugin 9.2.1 and Gradle 9.3 to 9.5, and Gradle runs on JDK 25 from 9.1. AGP 9 needs JDK 17 or newer. No extra install needed. Fallback if the first build disagrees: Microsoft OpenJDK 17 (ask first).

## 2026-12-12: Upgrade vitest-native 0.9.0 to 0.16.1 (dev dependency)

- **Decision:** bump the template's `vitest-native` dev dependency.
- **Options:** patch node_modules; disable the component tests; upgrade.
- **Why:** 0.9.0 transforms every `@flow` file under `node_modules/@react-native/`, and React Native 0.88's Babel preset is itself marked `@flow strict`, so it tried to compile the preset with itself ("Reentrant preset"). 0.16.1 fixes it with no config change. Not a new library. `scripts/reset-project.test.ts` stays excluded: it needs symlinks, which Windows blocks without Developer Mode, and Testigo no longer uses the reset script.

## 2026-12-12: Repo layout without workspaces

- **Decision:** `app/`, `proxy/`, `scripts/`, `docs/`, each with its own `package.json`.
- **Options:** npm workspaces; separate repos.
- **Why:** Metro on Windows handles hoisted workspace dependencies badly, and the three parts share no code worth a workspace.

## 2026-12-12: CoinGecko attribution

- **Decision:** the text "Data by CoinGecko API", linked to `https://www.coingecko.com/en/api/?utm_source=testigo&utm_medium=referral`, directly under every block of CoinGecko data.
- **Options:** the guide's text options ("Data provided by CoinGecko", "Price data by CoinGecko", "Source: CoinGecko", "Powered by CoinGecko API"); the CoinGecko logo plus "Data powered by".
- **Why:** https://brand.coingecko.com/resources/attribution-guide accepts hyperlinked text, placed close to the data, with optional UTM parameters. A logo is an alternative, not a requirement. "Data by CoinGecko API" is the hackathon's wording and matches the guide's API variant and link target. Never imply a partnership or endorsement.

## 2026-12-12: Tickers through `exchange_ids` and paging per exchange

- **Decision:** `/tickers` asks `/coins/{id}/tickers` once per exchange in a per-currency list (`proxy/src/config.ts`, ARS: binance, bitso, okex, bybit_spot), pages each until a page has fewer than 100 tickers (max 3), keeps `target == vs`, and drops CoinGecko-flagged stale and anomalous tickers, trades older than 24 hours, duplicates, and price outliers (Tukey fence, 3 x IQR with a 2% floor).
- **Options:** page through all of tether's tickers by volume; use `/exchanges/{id}/tickers?coin_ids=`.
- **Why:** tested on the public API: the first 400 tether tickers by volume contain no ARS pair, while `exchange_ids=binance` puts USDT/ARS on page 2. Ripio, Lemon, Buenbit and Belo are not tracked by CoinGecko. The list will be re-checked with the Analyst key.

## 2026-12-12: BOB is not a CoinGecko vs currency

- **Decision:** the proxy rejects `vs=bob` with `unsupported_vs`. The Bolivia design is decided in Milestone 1 planning (PLAN.md).
- **Why:** `/simple/supported_vs_currencies` returns 63 currencies, which include `ars` but not `bob`. The plan assumed Bolivian rates would come from CoinGecko directly.

## 2026-12-12: Proxy runtime and local development

- **Decision:** Hono app default-exported from `proxy/src/index.ts` (Vercel's zero-config Hono layout), `engines.node = 24.x`; local dev with `tsx` and `@hono/node-server` bound to 127.0.0.1:8787, loading `.env` with Node 24's `process.loadEnvFile`.
- **Options:** `vercel dev` locally (needs login and project link); dotenv.
- **Why:** works before Vercel is linked, has no extra runtime dependency, and the emulator reaches the host loopback through 10.0.2.2, so nothing listens on the LAN.

## 2026-12-12: Wallet identity URI

- **Decision:** `identity = { name: 'Testigo', uri: 'https://github.com/EstebanAnez/testigo' }`.
- **Why:** Seeker Connect requires an absolute `https` identity URI. A custom scheme makes the Seeker wallet end the session. The wallet shows the host in its consent sheet, and the public repo is honest about who is asking. May switch to the production site later.

## 2026-12-12: Agent skill folders not committed

- **Decision:** ignore `app/.agents/` and `app/.claude/`, and keep `app/skills-lock.json`.
- **Why:** `solana-mobile create` installed the skills as absolute-path symlinks into the user profile, which break on other machines and would leak a local path in a public repo.

## 2026-12-13: Install the SDK Command-line Tools from Google's repository manifest

- **Decision:** downloaded `commandlinetools-win-17093898_latest.zip` (the archive listed for `cmdline-tools;latest` in https://dl.google.com/android/repository/repository2-3.xml), verified its SHA-1 against that manifest, and extracted it to `Sdk\cmdline-tools\latest`.
- **Options:** wait for a manual Android Studio install; this.
- **Why:** the Android Studio install had not landed (no `cmdline-tools` folder) and the session was unattended. It is the same package Android Studio installs, in the same place. Note: the bundled `sdkmanager` now wraps the new Android CLI and expects `/`-separated package paths when called from Git Bash (cmd splits on `;`).

## 2026-12-13: Fair rate = CoinGecko anchor plus local exchange evidence, band spans both

- **Decision:** the fair band is `[min(anchor, evidenceMin) * (1 - m), max(anchor, evidenceMax) * (1 + m)]` with `m` = 1.5% (3+ exchanges), 2.5% (1 to 2), 4% (none). The anchor is CoinGecko's aggregated `/simple/price`; local exchange tickers are shown as evidence with exchange names, prices and spread, and a "local exchanges trade X% above/below the global rate" line.
- **Options:** anchor-only band; ticker median as the fair rate; a band centred on the anchor.
- **Why:** Esteban asked for the aggregated price as the anchor, with tickers as supporting evidence and a wider band when fewer than 3 exchanges report. Measured on 2026-12-13: anchor ARS 1,631, Binance and Bitso ARS 1,757 to 1,763 (+8%). A band centred on the anchor would call the real Binance price "Expensive", which is wrong for an Argentine user, while the ticker median alone would present two exchanges as "the market". Spanning both keeps both facts visible and honest.

## 2026-12-13: Public devnet faucet is closed

- **Decision:** the dev screen and scripts treat airdrop failures (HTTP 410 "The RPC faucet is closed on this cluster", 429, limit messages) as "use https://faucet.solana.com"; the demo payer is funded by hand once and redistributes small amounts.
- **Why:** `requestAirdrop` on api.devnet.solana.com now returns 410. Judge wallets will need fee SOL from the demo payer in Milestone 3.

## 2026-12-13: Solana Pay subset instead of `@solana/pay`

- **Decision:** implement transfer-request URL encode/parse, reference lookup and the verdict (real, short, fake token, failed) in `app/features/witness/witness-core.ts`, dependency free, shared by the app and the scripts.
- **Options:** `@solana/pay` 1.2.0.
- **Why:** `@solana/pay` 1.2.0 is built on `@solana/kit` 8.6, so it is compatible, but its entry imports `@solana/qr-code-styling` (a browser canvas library) into the React Native bundle, and `validateTransfer` only throws, so it cannot say "fake token" versus "short amount", which is Testigo's core output.

## 2026-12-13: Impostor test token uses Token-2022 metadata

- **Decision:** the devnet impostor is a Token-2022 mint with the MetadataPointer and TokenMetadata extensions ("Tether USD", USDT, 6 decimals), metadata JSON in `docs/token/impostor-usdt.json` and an on-chain `warning` field, both saying it is a worthless Testigo demo token on devnet.
- **Options:** classic SPL Token plus a Metaplex metadata account.
- **Why:** metadata lives inside the mint (one program, no Metaplex dependency, one transaction), and wallets and explorers read Token-2022 metadata. Real scam tokens on Solana mainnet use both programs, so either is a fair simulation.

## 2026-12-13: Share intake with `expo-sharing`

- **Decision:** receive shared text with `expo-sharing`'s `useIncomingShare()` (Expo SDK 58), enabled through its config plugin with `text/plain`, routed by `app/+native-intent.ts`.
- **Options:** `expo-share-intent` (third party).
- **Why:** the official Expo docs for SDK 58 document receiving shares on Android in `expo-sharing` (marked experimental). An official package matched to the SDK is lower risk than a third-party one.

## 2026-12-13: Native builds use SDK CMake 3.31.6 (Windows path length)

- **Decision:** install `cmake;3.31.6` with sdkmanager and point Gradle at it with `cmake.dir` in `app/android/local.properties` (generated folder, not in git; re-add the line after a clean prebuild).
- **Options:** move the repo to a shorter path or a `subst` drive; upgrade React Native to 0.88.1 for prebuilt libraries; EAS Build in the cloud.
- **Why:** the first debug build failed after 30 minutes in reanimated's native build: `ninja: error: mkdir(CMakeFiles/reanimated.dir/C_/Users/.../rnreanimated): No such file or directory`. The default CMake 3.22.1 ships ninja 1.10.2, which ignores Windows long paths; CMake 3.31.6 ships ninja 1.12.1, which supports them (LongPathsEnabled is already 1 on this machine). With it the build passed in 13 minutes. No repo move, no system change, no cloud account.

## 2026-12-13: Today and Check a deal UI choices

- **Decision:** two tabs (Today, Check a deal) with `expo-router/js-tabs`; a witness placeholder screen; the 30-day chart drawn with plain Views (rotated segments), no chart library; language follows the device (`Intl` locale, `es*` means Spanish) with an ES/EN toggle saved in AsyncStorage next to the chosen currency; the CoinGecko attribution stays in English ("Data by CoinGecko API") in both languages.
- **Options:** `react-native-svg` or a chart library; `expo-localization`; drawing the fair band behind the history line.
- **Why:** no new libraries for M1 (project rules). The band was dropped from the chart after the first screenshot: it is several times wider than the 30-day anchor range (local exchanges trade about 8% above), so it flattened the line and implied the history was the band. The attribution wording matches CoinGecko's guide exactly.

## 2026-12-13: Judge mode guards (proxy `/demo/*`)

- **Decision:** `POST /demo/fund` (0.02 SOL, once per wallet, refused when the wallet already holds 0.01 SOL), `POST /demo/pay` (`real` = full USDC, `fake` = impostor, `short` = 80% USDC, with the Solana Pay reference on the transfer) and `POST /demo/cosign` (signs only `Testigo receipt v1\nsha256:<hex>`). Every action checks the RPC genesis hash is devnet (cached 10 min), validates a strict zod body, caps at 50 tokens / 0.02 SOL, refuses a reference that was already paid, and rate limits per IP and per recipient wallet. The payer's balances are checked before sending, so an empty payer answers `payer_empty` instead of a vague error.
- **Options considered:** Vercel KV for rate limits; no limits at all; a signed nonce from the app.
- **Why:** in-memory limits need no new service or account, and the amounts are worthless devnet tokens, so the real risk is draining the payer, which the per-wallet and per-IP caps bound. Limits reset on a cold start; acceptable for a hackathon demo, noted as a risk. The secret is read lazily, only ever turned into a signer, and a test checks it never appears in responses or logs.

## 2026-12-13: Impostor report data

- **Decision:** `GET /token-report?expected=tether|usd-coin&received=<mint>` returns CoinGecko's coin data for the expected token (`/coins/{id}`: name, price, market cap, volume, rank) plus its onchain info (`/onchain/networks/solana/tokens/{mint}/info`: holders, `gt_verified`), the received mint's onchain data or `tracked: false` on a 404, and the mainnet lookalike `HBiHPHC6…DJUb` as a labeled sample. The app adds what the received mint calls itself on chain (Token-2022 metadata via `getAccountInfo` jsonParsed).
- **Options considered:** onchain search for lookalikes on every request; showing price only.
- **Why:** devnet mints are never indexed by CoinGecko, so "not tracked" is honest and is the red flag; the sample proves the attack exists on mainnet today. The lookalike trades near $1, so the report deliberately says price alone proves nothing. Cached 10 minutes.

## 2026-12-13: Witness on devnet and the QR code

- **Decision:** on devnet, "real dollars" is Circle devnet USDC for both USDT and USDC requests, and the UI says so ("Devnet test: real = Circle devnet USDC"). Mainnet mints for USDT and USDC are listed in `cluster-config.ts` but not active. The QR is drawn with plain Views from `qr` 0.6.0, which the template already ships through `@wallet-ui/core` (now a direct dependency at the same version).
- **Options considered:** `react-native-qrcode-svg` (needs `react-native-svg`, a native module and a rebuild); `@solana/pay`'s QR helper (browser canvas).
- **Why:** devnet has no real USDT; claiming otherwise would mislead. Reusing a library already in the bundle adds no code and no native module. Requests expire after 15 minutes; polling backs off from 1.5 s to 8 s.

## 2026-12-13: Receipt

- **Decision:** the deal is serialized as canonical JSON (keys sorted at every level, no whitespace) with amount, currency, mint, rate, recipient and sender wallets, side, timestamp, token, totals and the payment signature, hashed with SHA-256. Both parties sign the same text `Testigo receipt v1\nsha256:<hex>` with `signMessage`; both signatures are verified on the phone. Only the hash goes into the devnet memo (`testigo-receipt-v1:<hex>`). In judge mode the counterparty is the demo payer through `/demo/cosign`, labeled "Demo counterparty". Sharing uses React Native's built-in `Share` with a text receipt.
- **Options considered:** signing the raw JSON; an image receipt (needs a view-capture native module).
- **Why:** a fixed prefix means the counterparty endpoint can never be tricked into signing anything but a receipt hash; a hash-only memo puts no amounts or addresses on chain beyond the payment itself. A text receipt needs no new library and is verifiable by anyone.

## 2026-12-13: Release builds use the Vercel proxy only

- **Decision:** `resolveProxyUrl` ignores a plain-http `EXPO_PUBLIC_PROXY_URL` in release builds (`__DEV__` false), so `http://10.0.2.2:8787` can only reach development builds.
- **Why:** a release APK accidentally built with the local override would silently show "offline" to every judge.

## 2026-12-13: Proxy entry on Vercel

- **Decision:** the app factory lives in `src/create-app.ts`; `src/index.ts` imports the `Hono` type and default-exports the app; `tsconfig.json` sets `typeRoots: ["./node_modules/@types"]`.
- **Options considered:** a `vercel.json` with explicit functions; precompiling to JavaScript; downgrading TypeScript.
- **Why:** Vercel's Hono preset picks the first of `app`, `index`, `server`, `src/app`, `src/index`, `src/server`, requires that file to import `hono` itself, and compiles through a temporary tsconfig in `/tmp` that extends ours, so type roots must be anchored to the proxy folder. Each failure was reproduced locally before the fix.

## 2026-12-13: Judge demo amount and impostor mint

- **Decision:** the Witness amount defaults to 5 USDC. The impostor "Tether USD" mint (`H3Jtr6FCnQCrMKqAKJTSK4YWTSLk757i2Co42LSEZyec`, Token-2022) is committed in `proxy/src/demo/config.ts`; `DEMO_IMPOSTOR_MINT` can still override it.
- **Why:** each full judge run costs 9 test USDC (5 honest + 4 short), and the Circle faucet hands out 20 at a time. The mint address is public, so committing it means a redeploy is enough and no Vercel setting can drift from the code.

## 2026-12-13: Judge path heading and timings

- **Decision:** rename "Judge in 60 seconds" to "Judge it in a few minutes" and show the times measured on the clean-install run.
- **Options:** keep the 60-second heading; shorten the path (skip Check a deal or the wallet step) to fit 60 s; state the measured times.
- **Why:** the measured run took 87 s just to install, check a deal and connect a wallet, so a 60-second claim would be false. Each verdict appears within 15 s of the tap, which is the part that matters for judging.

## 2026-12-14: Judge demo amount lowered to 1 USDC

- **Decision:** the Witness amount defaults to 1 USDC, so the short payment is 0.8 and a full judge run costs 1.8 devnet USDC instead of 9. Supersedes the 5 USDC default.
- **Options:** keep 5 (9 per run, about 2 judges per faucet request); 1 (1.8 per run, about 11); lower still (0.1), which reads less clearly on screen.
- **Why:** the Circle faucet gives 20 USDC every 2 hours and the payer is shared by every judge. 1 and 0.8 are still clear on screen, and the short payment stays an exact 4/5 in base units.

## 2026-12-14: Design system

- **Decision:** one theme file (`app/constants/theme.ts`) holds every color, for light and dark; the app follows the device theme and starts light. Inter and JetBrains Mono are embedded at build time with the expo-font config plugin (one family per weight, no `fontWeight`). Components read colors through `makeStyles` and `useTheme`.
- **Options:** a styling library (Uniwind, Tamagui); loading fonts at runtime with `useFonts`; keeping the single light palette.
- **Why:** no new styling library was needed for one palette per scheme. Embedded fonts render on the first frame with no loading state. A grep for hex values outside the theme file is the check that nothing drifts.

## 2026-12-14: Verdict wording and status mapping

- **Decision:** "Expensive" and "Too good to be true" sentences quote the gap to the CoinGecko anchor price (the "fair price"), rounded to whole percent. Fake token compares the received mint with CoinGecko's mainnet USDT mint, with a note that devnet uses a stand-in. "Nothing arrived" and "check failed" use the caution status, not danger. In the judge sheet only the honest payer is a primary button. Every differing group of four characters is highlighted in the address comparison. Haptics wait 400 ms on Check a deal so typing does not buzz on every keystroke.
- **Options:** quoting the gap to the band edge (smaller, harder to explain); danger for every non-real result; highlighting only the first differing group.
- **Why:** one number people can check against the rate card. Danger is reserved for "do not hand anything over". The spec says the safe choice is the big button.

## 2026-12-14: Brand kit v1.1 in the app

- **Decision:** icon, adaptive icon (#2346E8 background, monochrome layer) and splash come straight from `docs/testigo-brand-kit/logo/`, unedited. The nine illustrations are inline react-native-svg components (`app/components/illustrations.tsx`) with their colors in the theme file, including a dark set; the four built from the halves (real-dollars, fake-token, short-amount, waiting) draw them with `HalvesMark`, so the art is what moves. `HalvesMark` uses Reanimated (already in the template). The ribbon pattern is used only behind the Witness QR frame and on the Receipt.
- **Options:** `react-native-svg-transformer` to import the SVG files; static illustrations next to a separate animated mark; the Animated API.
- **Why:** inline components need no new dependency and can follow the theme. Making the halves inside the illustration move avoids two marks on one screen. The kit asks for Reanimated when the template has it.

## 2026-12-14: Halves motion details

- **Decision:** Join slides both halves in from 1.5× the waiting gap with a 240 ms spring. Miss: the right half lands 8 px past its seat (overlapping the left half) with the coral copy behind. Short: the right half uses the short-stem path from `short-amount.svg` and stops at its seat without the spring. Waiting: ±22/240 of the art apart, breathing 6 px, 1.2 s loop. Verdict text enters 200 ms after the halves settle; a fallback shows it if they never report. Reduce motion: 150 ms cross-fades, no breathing, haptics kept. Verdict art is 160 px on the Witness verdict screens and the Receipt, 96 px on Check a deal (shares the screen with the offer) and in cards. Expensive uses short-amount and Too good uses fake-token, as the kit's table says. "Nothing arrived" and "check failed" have no art (not in the kit's table).
- **Options:** reading "overshoots" as staying to the right of the seat; a visible gap for "stops short".
- **Why:** each end frame matches the kit's still illustration for that state; the kit's motion notes are about how they get there.

## 2026-12-14: Screens the kit names that the app does not have

- **Decision:** no onboarding and no receipts history were built for this pass, so `no-deals` is unused and `fair-price` / `witness-qr` appear only on Today (loading and empty) and the Witness intro. The Receipt share is plain text, so the receipt illustration is in the Receipt header only.
- **Options:** build two onboarding screens and a stored history list the day before the deadline.
- **Why:** onboarding would add steps to the timed judge path, and a history list is a new feature with storage, not branding. Both are listed for Esteban to decide.

## 2026-12-14: Brand kit SVG with a key-shaped string

- **Decision:** `docs/testigo-brand-kit/logo/testigo-mark-light.svg` is not committed for now. The pre-commit hook flags an 86-88 character base58-shaped run inside its embedded C2PA content-credentials block; the rest of the kit is committed. The app does not need the file (its two paths are in `halves-mark.tsx`), and the PNG of the same mark is committed.
- **Options:** strip the content credentials from the file; skip `<metadata>` in SVGs in the hook; bypass the hook.
- **Why:** bypassing is not allowed, and changing the hook or the kit's provenance data is Esteban's call.

## 2026-12-14: Dark art on the deep payment request screen

- **Decision:** the waiting illustration on the payment request screen always uses the dark palette (`Illustration scheme="dark"`), whatever the device theme.
- **Options:** a new set of "on deep" colors; a lighter tint circle behind the light-theme art.
- **Why:** that screen is always deep navy, and the light-theme right half is the same navy, so its crossbar corner vanished where it leaves the tint circle (seen on the release build). The dark palette was made for that background.

## 2026-12-14: Wallet handoffs that survive a slow approval

- **Decision:** a local native module (`app/modules/wallet-handoff`) runs an Android `shortService` foreground service for the length of each wallet interaction. Connect and signMessage retry once by themselves when the session drops; the memo transaction is rebuilt with a fresh `confirmed` blockhash and sent once more when the wallet cannot submit it. If the session drops during the memo, the Receipt first looks for the memo on chain (`getSignaturesForAddress`, memo field) and only retries when nothing landed. After that, the button reads "Try again" and the deal stays on screen.
- **Cause found:** while the wallet was in front, Android froze Testigo as a cached app and destroyed its TCP sockets (logcat: `freezing <pid> com.estebananez.testigo`, then `Destroyed live tcp sockets`), which ended the Mobile Wallet Adapter websocket. The SDK reported `session-closed` ("Connection lost"). Separately, devnet now makes about 4.2 blocks per second, so a blockhash expires about 35 s after it is fetched.
- **Options:** a longer association timeout (it only covers connecting, not the request); a durable nonce for the memo (no expiry at all, but needs a nonce account per wallet and an extra approval or proxy work); retrying the memo blindly (could anchor twice).
- **Why:** the service keeps the process above the freezer cutoff with no permission prompt and stops by itself after 3 minutes. Verified on the emulator: connect approved after 84 s, signMessage after 63 s with a 30 s detour to the home screen, signMessage after 30 s with the screen locked, memo with two 30 s waits (expired once, then the automatic retry landed). Returning through the launcher icon instead of Recents still closes the wallet's screen (`singleTask`), which the retry covers.

## 2026-12-14: Faster Today on a cold start

- **Decision:** the three Today queries (rate, USDT tickers, USDC tickers) are prefetched at module load, before the first screen mounts, and every proxy GET times out after 8 s so a stalled request falls back to the cached or offline state instead of a long spinner.
- **Options:** a separate proxy warm-up ping (the prefetch already is one); persisting the React Query cache to disk (shows old prices on the first frame, more code and a stale-data label to design).
- **Why:** measured on the release build, cold start to live prices was already 3.4 to 4.1 s; the 29 s in the earlier run counted the APK install. Starting the requests during JS startup overlaps them with font and screen loading, at no cost.

## 2026-12-14: Judge mode resilience

- **Decision:** `/health` and `/demo/info` report the demo payer's SOL and USDC (cached 30 s, shared by concurrent requests, `null` when devnet cannot be read). The payer is "low" below 0.06 SOL or 3 USDC, and the judge sheet then shows a plain warning. The proxy and the app send devnet RPC requests to `api.devnet.solana.com` and repeat one on `devnet.rpcpool.com` only after an HTTP or network failure.
- **Options:** OnFinality and Ankr public devnet endpoints (OnFinality rate-limited `getSignaturesForAddress` in a live test; Ankr and dRPC need keys); retrying on any error (would resend a transaction the cluster rejected); a paid RPC (costs money).
- **Why:** `devnet.rpcpool.com` answered every method Testigo uses in a live test. JSON-RPC errors come back as normal responses, so only transport failures switch endpoints, and a resent signed transaction keeps its signature. 40 parallel requests across `/health`, `/rate`, `/tickers` and `/demo/info` all returned 200.

## 2026-12-14: The wallet signs the receipt memo, Testigo sends it

- **Decision:** when the wallet advertises `solana:signTransactions`, Testigo requests only a signature, submits the memo through its own RPC and resends the same bytes until it is confirmed. If the block height passes the blockhash's limit first, it builds a fresh memo and asks for one more signature by itself; "Try again" appears only after that also fails. Wallets without the feature keep using sign-and-send.
- **Options:** keep sign-and-send (Fake Wallet shows two screens for it, and the blockhash ages through both); drop Seeker Connect for plain Mobile Wallet Adapter to fetch the blockhash inside the session (gains a second or two: the authorize step is silent); a durable nonce (no expiry at all, but needs a nonce account per judge and a proxy change).
- **Why:** a devnet blockhash was measured at 38 s, so no fetch timing can cover a 60 s approval; a second attempt can. Sign-only removes one prompt, and because the app is the only sender, a failed wallet step cannot have left a memo behind, so the retry never duplicates one. Seeker Connect takes the payload before it opens the session, so the blockhash is fetched immediately before that call.
- **Not verified:** whether the Seeker's built-in wallet advertises `solana:signTransactions`; if not, it uses the sign-and-send path.

## 2026-12-14: Your deals stays on the phone

- **Decision:** every Witness verdict is saved with AsyncStorage (already a dependency), newest first, at most 200, one entry per transaction. The receipt's hash and memo are added once the memo is confirmed. Android backup is off (`android.allowBackup: false`).
- **Options:** a server-side history (needs accounts and stores who paid whom); SQLite (a new library for a short list); rebuilding the list from the chain (cannot tell which payments were witnessed).
- **Why:** sellers come back to look up a past payment, and the list names amounts and times, so it should not leave the phone. With backup on, Android would have copied it to the user's Google account, which made "only on this phone" false.

## 2026-12-14: The Seeker Genesis Token is information, never a verdict

- **Decision:** the proxy checks the payer's wallet on mainnet with `@solana-mobile/skr-genesis-token`, pinned at 1.0.1, caches the answer for 10 minutes and returns 503 when the check fails, which the app shows as nothing at all.
- **Options:** checking from the phone (every phone would call a mainnet RPC, with no shared cache); raising or lowering a verdict with it; version 1.0.2 (published only hours earlier).
- **Why:** holding the token says the wallet has a Seeker, not that the payer is honest, and a wallet without one is normal. The payer does not sign anything for Testigo, so this is a public fact about an address, not proof of who is paying.

## 2026-12-14: No dApp Store config.yaml

- **Decision:** the store values live in `docs/dapp-store/SUBMIT.md` and `listing.md`, ready to paste into the Publisher Portal.
- **Options:** writing the `config.yaml` that older CLI versions used.
- **Why:** the current CLI (1.0.1) does not read one, and older versions no longer work, so the file would do nothing.

## 2026-12-15: Bolivianos and Uruguayan pesos from CoinGecko's global price

- **Decision:** BOB and UYU are in the currency picker. Their range is CoinGecko's price with the existing 4% margin for "no local evidence", with a note that no local exchange reports them, and no chart.
- **Checked first:** CoinGecko priced USDT at 12.01 BOB and 41.49 UYU; the official rates were 11.87 (Banco Central de Bolivia, Dec 15) and about 41.5 (Uruguay interbank, Dec 14). CoinGecko added both on Oct 20, 2026 to `/simple/price`, not to `/market_chart` or `/simple/supported_vs_currencies`.
- **Options:** leaving them out; matching exchange tickers by symbol (rejected: Gate and KuCoin list a crypto token called BOB at about $0.001, which would corrupt the range).
- **Why:** Bolivia is one of the two countries Testigo is written for.

## 2026-12-15: A peg check that only informs

- **Decision:** `/rate` asks for `usd` in the same CoinGecko call. More than 1% away from $1 shows a calm warning on Today and Check a deal; otherwise one small line on the price card. It never changes a verdict.
- **Not built:** mint authority, freeze authority and honeypot flags in the impostor report. For the lookalike sample CoinGecko returns null, null and "unknown", so there is nothing to show; for real USDT it returns "yes" for both authorities, which would read as a warning.

## 2026-12-15: Image metadata removed

- **Decision:** strip the embedded metadata from the brand kit (PNG and SVG) and its copies in `app/assets/brand/` and `docs/dapp-store/`. Esteban's call; it replaces the earlier choice to keep the kit's files unedited.
- **Options:** keep the metadata; re-export the images; remove only the metadata blocks.
- **Why:** removing only the blocks leaves the image data untouched. All 56 files were compared before and after: same pixels for the PNGs, same browser render for the SVGs.
