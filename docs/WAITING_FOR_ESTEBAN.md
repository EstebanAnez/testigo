# Waiting for Esteban

Things only you can do, in order. Each has exact clicks. Checked on 2026-12-13 at the start of the Milestone 3 session.

| Item | Status when checked |
| --- | --- |
| Devnet SOL for the payer | **Not received**: `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy` has 0 SOL and has never had a transaction |
| Devnet USDC for the payer | **Not received**: no USDC token account |
| Proxy on Vercel | **Done**: `https://testigo-proxy.vercel.app/health` returns `keyConfigured: true`, `demoConfigured: true` (impostor mint still unset) |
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

## 4. Proxy on Vercel: done (2026-12-13)

Live at `https://testigo-proxy.vercel.app` (project `testigo-proxy`, team snippet4). `/health` shows `keyConfigured: true` and `demoConfigured: true`; `/rate`, `/tickers`, `/history`, `/token-report` and `/demo/info` answer 200.

Still to do after item 3 creates the impostor mint, in a VS Code terminal:
```powershell
cd proxy
npx vercel env add DEMO_IMPOSTOR_MINT production   # paste the mint from scripts/devnet.json (public, not secret)
npx vercel deploy --prod --yes
```
Skip this if the mint is committed in `proxy/src/demo/config.ts` instead; then only the redeploy is needed.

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
