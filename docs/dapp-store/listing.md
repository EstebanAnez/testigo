# Solana dApp Store listing (draft, not submitted)

## Assets in this folder

| Asset | File | Size |
| --- | --- | --- |
| App icon | `icon-512.png` (brand kit `logo/testigo-icon-square.png`, no transparency) | 512 × 512 |
| Banner | `banner-1200x600.png` (brand kit `store/dapp-banner-1200x600.png`) | 1200 × 600 |
| Screenshot 1: Today | `screenshots/1-today.png` | 1080 × 2400 |
| Screenshot 2: Check a deal | `screenshots/2-check-a-deal.png` | 1080 × 2400 |
| Screenshot 3: Witness QR | `screenshots/3-witness-qr.png` | 1080 × 2400 |
| Screenshot 4: Real dollars | `screenshots/4-real-dollars.png` | 1080 × 2400 |
| Screenshot 5: Fake token, mint comparison | `screenshots/5-fake-token.png` | 1080 × 2400 |
| Screenshot 6: Short amount | `screenshots/6-short-amount.png` | 1080 × 2400 |
| Screenshot 7: Signed receipt | `screenshots/7-receipt.png` | 1080 × 2400 |

All seven screenshots are in story order and come from the signed v1.1.0 release APK (no developer menu) on 2026-12-14, in English. Screenshots 1, 2, 3 and 5 were taken with Android's demo-mode status bar (9:41). Screenshots 4, 6 and 7 come from a run the same night on an earlier v1.1.0 build (before the wallet handoff fix, which does not change these screens); only their system status bar strip (the top 130 px) was replaced with the demo-mode one, and the app content is untouched.

## Name

Testigo

## Short description

A witness for person-to-person dollar deals: fair rates, fake tokens and short payments caught on-chain.

## Long description

Buying or selling USDT and USDC with a stranger? Testigo is your witness.

- **Today:** the fair dollar range in ARS, BRL, MXN, CLP or EUR, built from CoinGecko prices and local exchanges, with the evidence shown.
- **Check a deal:** paste or share an offer from WhatsApp ("Vendo 500 usdt a 1.560"). Testigo reads it and tells you if it is fair, expensive or too good to be true.
- **Witness:** show the payer a Solana Pay QR for the exact amount. Testigo watches the chain and tells you, before you hand over cash, whether real dollars arrived, a fake token with the same name arrived, or the amount came up short.
- **Receipt:** both sides sign the deal and its hash is anchored on Solana.

Spanish and English. Works with the Seeker's built-in wallet through Seeker Connect, or any Mobile Wallet Adapter wallet.

This build runs on Solana devnet. Its test tokens are worthless, and judge mode lets you simulate an honest buyer, a scammer and a short payment.

Data by CoinGecko API.

## Publishing configuration

Checked against the Solana Mobile publishing guide:

- **App ID:** package `com.estebananez.testigo`, version `1.0.0`, `versionCode` 1 (in `app/app.json`).
- **Build:** a signed APK from `assembleRelease`, not an AAB. It is signed with the release key in `%USERPROFILE%\.testigo-keys`, outside the repo; the certificate subject is `CN=Testigo`, not the debug key. Check the certificate before every upload with `apksigner verify --print-certs`.
- **No config file:** publishing CLI 1.0.1 and newer reads the listing from the publisher portal (publish.solanamobile.com) and only uploads versions. The listing text and assets above are entered in the portal.
- **Not done (needs Esteban):**
  - a publisher keypair that Esteban generates himself;
  - portal registration and App NFT, about 0.2 SOL on mainnet;
  - a `DAPP_STORE_API_KEY`.
- **No dry run:** the CLI has no dry-run mode, and running it needs a publisher keypair and an API key. The listing has therefore not been validated by the CLI.
- **Before submitting:** a privacy policy URL is required. Testigo stores no personal data on a server: the proxy sees only public wallet addresses and the requests it serves.
