# Waiting for Esteban

Things only you can do, in order. Each has exact clicks. Checked live on 2026-12-13 after the clean-install smoke test.

| Item | Status when checked |
| --- | --- |
| Devnet SOL for the payer | **Done**: 9.95 SOL |
| Devnet USDC for the payer | You are topping it up; a full judge run now costs 1.8 USDC |
| Impostor mint | **Done**: `H3Jtr6FCnQCrMKqAKJTSK4YWTSLk757i2Co42LSEZyec`, committed in `proxy/src/demo/config.ts` |
| Proxy on Vercel | **Done**: `https://testigo-proxy.vercel.app/health` returns `keyConfigured: true`, `demoConfigured: true`; `/demo/info` shows the impostor mint |
| GitHub release `v1.0.0` | **Draft**, not published |

## 1. Top up devnet USDC before judging (repeat every couple of hours while judges test)

Each judge run spends 1.8 devnet USDC (1 for the honest buyer, 0.8 for the short payment; the fake token is free), so 20 USDC covers about 11 judges. A judge who types a larger amount spends more (the cap is 50).

1. Open https://faucet.circle.com.
2. Choose **USDC** and network **Solana Devnet**.
3. Address: `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`
4. Click **Send 20 USDC**. One request per 2 hours.

SOL is fine: each judge uses about 0.03 SOL, so 9.95 SOL covers more than 300 judges.

## 2. Optional: set DEMO_IMPOSTOR_MINT on Vercel

Not needed: the mint is committed in `proxy/src/demo/config.ts` and production already serves it. Only if you want the env var to override it, in a VS Code terminal:

```powershell
cd proxy
npx vercel env add DEMO_IMPOSTOR_MINT production
```

When it asks for the value, paste `H3Jtr6FCnQCrMKqAKJTSK4YWTSLk757i2Co42LSEZyec` (public, not secret). If it asks whether the value is sensitive, answer No. Then redeploy:

```powershell
npx vercel deploy --prod --yes
```

## 3. Review and publish the GitHub release

1. Open https://github.com/EstebanAnez/testigo/releases.
2. Open the draft **Testigo v1.0.0**, read the notes, check that `testigo-1.0.0.apk` is attached.
3. Click **Publish release**. After that, the README's install step works for judges.

## 4. Only if you want the Solana dApp Store listing (not needed for the hackathon)

Listing assets are ready in `docs/dapp-store/` (screenshots retaken on the release build). Publishing needs things only you can create:

1. A publisher keypair you generate yourself, so its seed phrase never passes through a session: `solana-keygen new --outfile $HOME\.config\solana\publisher.json` (needs the Solana CLI installed globally, which needs your OK).
2. Register at https://publish.solanamobile.com with that wallet, fund it with about 0.2 mainnet SOL (real money), create the listing for package `com.estebananez.testigo` and mint the App NFT.
3. Create an API key under **Dashboard → Settings → API keys**.
4. A privacy policy URL.

## Done earlier

- VS Code fully restarted (PATH).
- Release signing key backed up (`%USERPROFILE%\.testigo-keys`).
- Demo payer funded with devnet SOL and USDC.
- Proxy deployed to Vercel with `COINGECKO_API_KEY` and `DEMO_PAYER_SECRET` as production secrets.
