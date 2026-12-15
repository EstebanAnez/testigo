# Waiting for Esteban

Things only you can do, in the order to do them. Checked live on 2026-12-14, after the v1.1.1 build.

| Item | Status when checked |
| --- | --- |
| Demo wallet | 9.78 devnet SOL and 19.1 devnet USDC: about 10 full judge runs |
| Proxy on Vercel | Up to date: `/health` shows the balances |
| GitHub release `v1.1.0` | Published, Latest |
| GitHub release `v1.1.1` | **Draft** (step 1) |

## 1. Review and publish v1.1.1

1. Open https://github.com/EstebanAnez/testigo/releases.
2. Open the draft **Testigo v1.1.1**, read the notes, check that `testigo-1.1.1.apk` is attached.
3. Keep **Set as the latest release** ticked and click **Publish release**. The README links to the latest release and describes v1.1.1's one-prompt memo, so publish before sending judges there.

## 2. Keep the demo wallet topped up while judges test

Follow [docs/JUDGE_MODE_OPS.md](JUDGE_MODE_OPS.md). Each full judge run spends 1.8 USDC.

## 3. Decide: the brand kit SVG and the pre-commit hook

`docs/testigo-brand-kit/logo/testigo-mark-light.svg` is not committed: the hook flags a base58-shaped string inside its embedded content-credentials metadata. Options: strip the `<metadata>` block from the file, or let the hook skip `<metadata>` in SVGs. Either is fine; the app does not use the file.

## 4. Record the demo video

Raw clips and stills are in `docs/video-clips/` (not committed); the list with durations is in `docs/video-clips/README.md`. The submission draft is `docs/SUBMISSION.md`: add the video link there.

## 5. Only if you want the Solana dApp Store listing (not needed for the hackathon)

Listing assets are ready in `docs/dapp-store/` (seven screenshots in story order). Publishing needs things only you can create:

1. A publisher keypair you generate yourself: `solana-keygen new --silent --outfile $HOME\.config\solana\publisher.json` (needs the Solana CLI installed globally, which needs your OK).
2. Register at https://publish.solanamobile.com with that wallet, fund it with about 0.2 mainnet SOL (real money), create the listing for package `com.estebananez.testigo` and mint the App NFT.
3. Create an API key under **Dashboard → Settings → API keys**.
4. A privacy policy URL.

## Done earlier

- Proxy deployed (production `/health` shows the payer balances), v1.1.0 published, demo wallet topped up.
- Slow approvals of the receipt memo: fixed in v1.1.1 without a durable nonce.
- Release signing key backed up (`%USERPROFILE%\.testigo-keys`).
- Demo wallet funded with devnet SOL; impostor mint created and committed.
- Proxy deployed to Vercel with `COINGECKO_API_KEY` and `DEMO_PAYER_SECRET` as production secrets.
