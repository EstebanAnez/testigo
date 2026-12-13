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
