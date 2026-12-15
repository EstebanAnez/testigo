# Testigo privacy policy

Last updated: December 15, 2026. Applies to the Testigo Android app, version 1.2.0 and later, and its server.

Testigo has no accounts, no ads, no analytics and no tracking. It never holds your money or your private keys.

## What stays on your phone

- Your language and currency.
- Your deals: each payment you witnessed, with its verdict, amount, token, time, transaction signature and, if you made one, the receipt's hash and memo transaction. **Clear all** on the Your deals screen deletes the list.
- The wallet connection that your wallet app granted, so you do not have to connect every time.
- A note that your wallet already received its test SOL (judge mode).

Testigo turns Android backup off, so this data is not copied to your Google account. Uninstalling the app deletes it.

The text of an offer you paste or share is read on your phone and is never sent anywhere. Testigo reads the clipboard only when you tap **Paste**.

## What leaves your phone

**Testigo's server** (`testigo-proxy.vercel.app`) receives:

- the currency and coin, to get prices;
- the address of a token you received, to look it up on CoinGecko;
- the payer's public wallet address, when you open **Why?** on a payment, to check for a Seeker Genesis Token;
- in judge mode only: your public wallet address, the amount and the payment reference, so the demo wallet can pay you test tokens, and the receipt's hash, so the demo counterparty can sign it.

The server has no database. It keeps recent answers in memory for a few minutes, and counts requests per IP address in memory to prevent abuse. It is hosted by Vercel, which processes IP addresses and request logs under [its own privacy policy](https://vercel.com/legal/privacy-policy).

**CoinGecko** receives only the currency, coin or token address, and only from the server, never from your phone.

**Solana network nodes** (`api.devnet.solana.com` and `devnet.rpcpool.com`) receive your public wallet address and payment references from your phone, because that is how Testigo watches for a payment. Like any website, they can see your IP address. The server asks `api.mainnet-beta.solana.com` about the payer's public address.

**Your wallet app** receives the messages and transactions you are asked to sign. It has its own privacy policy.

## What is public forever

Payments and receipt memos are written to the Solana blockchain. Anyone can see them and nobody can delete them, including you. The memo holds only the receipt's hash, not the deal's details.

If you open a link to Solana Explorer or CoinGecko, that website's own policy applies.

## Children

Testigo is not meant for children under 18.

## Changes and contact

Changes to this policy are published in this file, with its full history in the repository. For questions, [open an issue](https://github.com/EstebanAnez/testigo/issues). Issues are public, so do not post personal information there.
