# Waiting for Esteban

Things only you can do, in order. Each has exact clicks. Checked on 2026-12-13 at the start of the Milestone 3 session.

| Item | Status when checked |
| --- | --- |
| Devnet SOL for the payer | **Not received**: `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy` has 0 SOL and has never had a transaction |
| Devnet USDC for the payer | **Not received**: no USDC token account |
| Proxy on Vercel | **Not deployed**: `testigo-proxy.vercel.app` answers `DEPLOYMENT_NOT_FOUND`, and your Vercel account has no `testigo-proxy` project (only `safesend` and `snippet`) |
| VS Code restarted | Taken as done |
| Signing key backed up | Taken as done (cannot be checked from here) |

## 1. Devnet SOL for the demo payer (unblocks everything on-chain)

A likely cause: the faucet got a different address, or the request never finished. Copy the address below exactly.

1. Open https://faucet.solana.com.
2. Click **Sign in with GitHub** (top right) so the limit is higher.
3. **Wallet Address**: `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`
4. Network: **Devnet**. Amount: the largest offered.
5. Click **Confirm Airdrop** and wait for the green message. Repeat once if it lets you.
6. Check it worked: open https://explorer.solana.com/address/3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy?cluster=devnet and look for a SOL balance above 0.

Each judge uses about 0.03 SOL (the 0.02 SOL top-up, token accounts and fees), so 5 SOL covers more than 100 judges.

## 2. Devnet USDC for the demo payer

1. Open https://faucet.circle.com.
2. Choose **USDC** and network **Solana Devnet**.
3. Address: `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`
4. Click **Send 20 USDC**. One request per 2 hours; a second one later helps (each honest-buyer demo spends the requested amount, 10 by default).

## 3. After 1 and 2: tell the next session "payer funded"

The session then runs this (scripted, about 5 minutes):

```powershell
cd scripts
npx tsx create-impostor-mint.ts      # writes the impostor mint into scripts/devnet.json
```

Then it puts the printed mint into `proxy/src/demo/config.ts` (`DEVNET_IMPOSTOR_MINT`), so "Simulate scammer" works.

## 4. Deploy the proxy to Vercel (unblocks the release APK and judge mode)

The release APK only talks to `https://testigo-proxy.vercel.app`. I tried to create the project with your existing Vercel login, but my permission settings blocked that step, so it is yours.

1. In VS Code: **Terminal → New Terminal**.
2. Run:
   ```powershell
   cd proxy
   npx vercel link --project testigo-proxy
   ```
   If asked **Set up "~\Documents\Testigo\proxy"?** → `y`. **Which scope?** → your personal account. **Link to existing project?** → `n`. **Project name?** → `testigo-proxy`. **Code directory?** → `./`.
3. Add the environment variables. Each command asks for the value: paste it and press Enter. Answer `y` if asked whether it is sensitive.
   ```powershell
   npx vercel env add COINGECKO_API_KEY production
   npx vercel env add DEMO_PAYER_SECRET production
   ```
   - `COINGECKO_API_KEY`: your CoinGecko key.
   - `DEMO_PAYER_SECRET`: open `proxy\.env` in VS Code, copy the value after `DEMO_PAYER_SECRET=` (a devnet-only key, worthless anywhere else), paste it, then close the file without changing it.
   - Once step 3 has created the impostor mint: `npx vercel env add DEMO_IMPOSTOR_MINT production` with the mint address from `scripts/devnet.json` (public, not secret). Skip this if the address is already in `proxy/src/demo/config.ts` before you deploy.
4. Deploy:
   ```powershell
   npx vercel deploy --prod
   ```
5. Check: open `https://testigo-proxy.vercel.app/health`. You should see `"keyConfigured":true` and `"demoConfigured":true`.
6. If the production URL is not exactly `https://testigo-proxy.vercel.app`, tell the next session the real URL (it goes into `app/utils/proxy-url.ts`).

## 5. Review and publish the GitHub release (after 1 to 4)

The release APK has to be built against the live proxy, so the draft `v1.0.0` release comes after step 4. Then: GitHub → **Releases** → open the draft → read the notes → **Publish release**.

## 6. Only if you want the Solana dApp Store listing (not needed for the hackathon)

Listing assets are ready in `docs/dapp-store/`. Publishing needs things only you can create:

1. A publisher keypair you generate yourself, so its seed phrase never passes through a session: `solana-keygen new --outfile $HOME\.config\solana\publisher.json` (needs the Solana CLI installed globally, which needs your OK).
2. Register at https://publish.solanamobile.com with that wallet, fund it with about 0.2 mainnet SOL (real money), create the listing for package `com.estebananez.testigo` and mint the App NFT.
3. Create an API key under **Dashboard → Settings → API keys**.

## Done earlier

- VS Code fully restarted (PATH).
- Release signing key backed up (`%USERPROFILE%\.testigo-keys`).
