# Waiting for Esteban

Things only you can do, in the order to do them. Checked live on 2026-12-14 at the end of the overnight session.

| Item | Status when checked |
| --- | --- |
| Demo wallet devnet SOL | 9.85 SOL: fine for hundreds of judges |
| Demo wallet devnet USDC | **1.9 USDC: low.** One more full judge run fits; top up first (step 2) |
| Proxy on Vercel | Running the **previous** version: `/health` does not show the balances yet (step 1) |
| GitHub release `v1.1.0` | **Draft**, not published (step 3). `v1.0.0` is also still a draft |

## 1. Deploy the proxy update (2 minutes)

Tonight's proxy changes (balances in `/health`, the low-balance flag, the devnet RPC fallback) are pushed to `main` and CI is green, but this Vercel project does not deploy on push, and the deploy command was not run without you. In a VS Code terminal:

```powershell
cd proxy
npx vercel deploy --prod --yes
```

Then open https://testigo-proxy.vercel.app/health. `data.payer` should show `sol`, `usdc` and `low`. Until this is done, the app's low-balance warning cannot appear (the app reads it from the proxy).

## 2. Top up devnet USDC (repeat while judges test)

Follow [docs/JUDGE_MODE_OPS.md](JUDGE_MODE_OPS.md), step 2: https://faucet.circle.com → **USDC** → **Solana Devnet** → address `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy` → **Send**. Each judge run spends 1.8 USDC.

Right after step 1, while the wallet is still under 3 USDC, is the one moment to see the low-balance warning: open Witness → Show payment QR → Simulate the payer. The sheet should show "The demo wallet is running low on devnet funds…". It was not seen on screen tonight.

## 3. Review and publish the GitHub release

1. Open https://github.com/EstebanAnez/testigo/releases.
2. Open the draft **Testigo v1.1.0**, read the notes, check that `testigo-1.1.0.apk` is attached.
3. Click **Publish release**. The README's install step points judges there.
4. Optionally delete the old **v1.0.0** draft (three-dot menu → Delete), so judges see one release.

## 4. Decide: durable nonce for the receipt memo (optional)

The memo transaction expires about 35 s after Testigo builds it (devnet blockhash lifetime). Fake Wallet asks twice (authorize, then send), so a judge who waits more than about 35 s across both prompts gets "Try again" (the deal is kept, and the retry lands). A durable nonce would remove the limit, but needs a nonce account and either an extra approval or the proxy as nonce authority: roughly half a day of work and a new risk two days before judging. Recommendation: leave it, the README states the limit.

## 5. Decide: the brand kit SVG and the pre-commit hook

`docs/testigo-brand-kit/logo/testigo-mark-light.svg` is not committed: the hook flags a base58-shaped string inside its embedded content-credentials metadata. Options: strip the `<metadata>` block from the file, or let the hook skip `<metadata>` in SVGs. Either is fine; the app does not use the file.

## 6. Record the demo video

Raw clips and stills are in `docs/video-clips/` (not committed); the list with durations is in `docs/video-clips/README.md`. The submission draft is `docs/SUBMISSION.md`: add the video link there.

## 7. Only if you want the Solana dApp Store listing (not needed for the hackathon)

Listing assets are ready in `docs/dapp-store/` (seven screenshots in story order). Publishing needs things only you can create:

1. A publisher keypair you generate yourself: `solana-keygen new --silent --outfile $HOME\.config\solana\publisher.json` (needs the Solana CLI installed globally, which needs your OK).
2. Register at https://publish.solanamobile.com with that wallet, fund it with about 0.2 mainnet SOL (real money), create the listing for package `com.estebananez.testigo` and mint the App NFT.
3. Create an API key under **Dashboard → Settings → API keys**.
4. A privacy policy URL.

## Done earlier

- Release signing key backed up (`%USERPROFILE%\.testigo-keys`).
- Demo wallet funded with devnet SOL; impostor mint created and committed.
- Proxy deployed to Vercel with `COINGECKO_API_KEY` and `DEMO_PAYER_SECRET` as production secrets.
