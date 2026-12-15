# Submit Testigo to the Solana dApp Store

Checked against the [official guide](https://docs.solanamobile.com/dapp-store/submit-new-app) on December 15, 2026. Nothing has been submitted yet.

There is no `config.yaml`. Older versions of the publishing CLI used one; the current CLI (1.0.1) does not read it. The listing is typed into the [Publisher Portal](https://publish.solanamobile.com), so the values to paste are below.

## Before you start

- **Testigo runs on devnet only.** The guide does not say whether a devnet app is accepted. Ask before paying for anything: on the [Solana Mobile Discord](https://discord.gg/solanamobile), take the **Developer** role in `#developer`, then open a ticket in `#dev-answers`.
- **Cost:** a small amount of mainnet SOL for the App NFT and the release, about 0.2 SOL. The portal shows the exact amount before you approve.
- **Terms of use:** the portal requires a public page with terms of use, separate from the privacy policy. **This page does not exist yet.**
- **Two things can never be replaced:** the release signing key in `%USERPROFILE%\.testigo-keys` and the publisher wallet. Back up both outside this PC. Without them you cannot update the app.

## Steps

1. Write the terms of use and publish them on a public HTTPS page.
2. Create a new Solana wallet in a browser extension (Solflare or Phantom), used only for publishing. Save its recovery phrase offline. Add a small amount of mainnet SOL.
3. Go to https://publish.solanamobile.com and sign up with your email, name and password. A code arrives by email.
4. Create the publisher profile: choose **individual**, enter your name and the website from the table below.
5. Complete the identity check (KYC). You cannot add an app until it is approved.
6. Press **Connect Wallet** and connect the publishing wallet.
7. Add the app with the values below and upload the images. Press **Save** and approve the transaction. This creates the App NFT.
8. Go to **Releases**, press **New Version**, upload the signed APK from the GitHub release and paste the What's New text. Press **Submit** and approve every transaction your wallet shows.
9. Wait for the review. The answer comes by email, usually within 3 to 4 business days.

## Values to paste

| Field | Value |
| --- | --- |
| App name | Testigo |
| Package name | `com.estebananez.testigo` (cannot be changed later) |
| Short description (50 characters at most) | Fair dollar rates. Fake tokens caught on-chain. |
| Long description | See [listing.md](listing.md#long-description) |
| Website | https://github.com/EstebanAnez/testigo |
| Privacy policy | https://github.com/EstebanAnez/testigo/blob/main/docs/PRIVACY.md |
| Terms of use | `<YOUR TERMS OF USE URL>` |
| Support email | `<YOUR SUPPORT EMAIL>` (shown to users) |
| Contact email | `<YOUR CONTACT EMAIL>` |
| Icon | `icon-512.png` |
| Banner | `banner-1200x600.png` |
| Screenshots (4 to 8) | `screenshots/1-today.png` to `screenshots/7-receipt.png`, in that order |
| What's New | First release: fair rates, Check a deal, Witness, signed receipts, and your deal history. |

The guide asks for portrait previews in 9:16. Ours are 1080 × 2400, which is taller. If the portal refuses them, they need to be cropped or padded.

## Updates from the command line (optional, later)

The CLI can only publish new versions of an app that already exists in the portal. Raise `versionCode` first. The APK must be signed with the same key.

```bash
# DAPP_STORE_API_KEY comes from the portal: Settings > API keys. Never commit it.
export DAPP_STORE_API_KEY='<YOUR PORTAL API KEY>'

npx @solana-mobile/dapp-store-cli@1.0.1 \
  --apk-file ./testigo-<VERSION>.apk \
  --keypair '<PATH TO YOUR PUBLISHER KEYPAIR, OUTSIDE THIS REPO>' \
  --whats-new '<WHAT CHANGED>'
```

The CLI needs the publisher wallet as a keypair file. If the wallet lives in a browser extension, publish updates from the portal instead of exporting its key.
