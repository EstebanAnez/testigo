# Superteam Earn submission draft: Testigo

Draft answers for the Long Tail (Superteam × CoinGecko) form, Seeker Mobile Apps track. Every claim below matches the README; check the links before submitting.

**Demo video:** https://youtu.be/mo7wvjigmIk

**Release (APK):** https://github.com/EstebanAnez/testigo/releases/latest (v1.2.1)

## One-line pitch

Testigo is a phone-side witness for person to person dollar deals in Latin America: it tells you whether a USDT rate is fair, then watches the chain while you get paid and calls out fake tokens and short payments before you hand over cash.

## The problem

In Argentina and Bolivia people buy and sell USDT and USDC with strangers on WhatsApp or face to face, usually for cash. Three things go wrong:

- **Bad rates:** the offer is far from what local exchanges pay, or "too good to be true" bait.
- **Fake tokens:** a token called "USDT" with the right logo but a different mint arrives in the wallet. Most wallets show the name, not the mint.
- **Short payments:** less than agreed arrives, and the buyer is already walking away.

The seller usually has one phone, one chat and a few seconds to decide.

## The solution

Testigo has three main screens:

1. **Today:** the fair USDT or USDC range in the local currency (ARS, BOB, BRL, MXN, CLP, UYU, EUR), from CoinGecko's price and the local exchange tickers, with a 30-day chart. Bolivia and Uruguay have no local exchange data, so their range uses CoinGecko's global price only, and the app says so.
2. **Check a deal:** paste or share the chat message ("Vendo 1000 usdt a 1.420, solo hoy"). Testigo reads it, Spanish number formats and slang included, and answers *Fair*, *Expensive* or *Too good to be true*.
3. **Witness:** show a Solana Pay QR for the exact amount. Testigo watches the chain and answers *Real dollars*, *Fake token* (with an impostor report: what arrived next to the CoinGecko-verified token) or *Short amount*. After a real payment, both sides can sign a receipt whose hash is anchored in a devnet memo.

Every verdict is saved in **Your deals**, on the phone only, with its amount, time, Explorer link and receipt hash. That gives a seller a reason to come back: a record of every payment they checked.

## How CoinGecko is core

Without CoinGecko data there is no fair range, no price verdict and no impostor report. A small proxy keeps the API key off the phone.

| CoinGecko endpoint | What it powers |
| --- | --- |
| `/simple/price` | The reference price and 24 h change on Today and in Check a deal, and a warning when USDT or USDC drifts more than 1% from $1 |
| `/coins/{id}/tickers` | The fair range: local exchange prices, with stale and anomalous ones removed, then the median and quartiles |
| `/coins/tether/market_chart` | The 30-day chart on Today |
| `/simple/supported_vs_currencies` | Rejecting currencies CoinGecko does not support |
| `/coins/{id}` | The verified side of the impostor report: name, mainnet mint, price, market cap, volume |
| `/onchain/networks/solana/tokens/{mint}/info` | The received side: holders, top-10 concentration, verified flag; "not tracked by CoinGecko" is itself a red flag |
| `/onchain/networks/solana/tokens/{mint}?include=top_pools` | A labeled sample of a real mainnet lookalike, so the user sees what impostors look like |

Every screen with CoinGecko data says "Data by CoinGecko API" with a link.

## How Solana Mobile is used

- Scaffolded from the official `expo-kit-minimal` template with `npx solana-mobile@latest create`; transactions use `@solana/kit`.
- **Seeker Connect** for the wallet button: the Seeker's built-in wallet, with any Mobile Wallet Adapter wallet as the fallback. Tested on an emulator with Solana Mobile's Fake Wallet.
- **signMessage** for the receipt: the user signs the deal hash, and both signatures are verified on the phone.
- **Solana Pay** transfer requests with a fresh reference, found with `getSignaturesForAddress` and checked for mint, owner, amount and confirmation.
- A **memo transaction**, signed by the user's wallet, anchors the receipt hash on devnet.
- **Seeker Genesis Token:** under **Why?**, a verdict shows whether the payer's wallet holds one, checked on mainnet through the proxy with Solana Mobile's `@solana-mobile/skr-genesis-token`. Information only; not tested on a real Seeker.
- Wallet handoffs survive a slow approval: Testigo keeps itself running while the wallet is open, and rebuilds an expired memo and retries once by itself before showing a "Try again" that keeps the deal.

## Why it only makes sense on a phone

The deal happens in a chat app and on the street. The offer arrives as a message, so Testigo sits in Android's share sheet. The payment goes to the wallet on the same phone, and the QR is shown to the buyer standing in front of you. The verdict has to come before the cash changes hands, in the seller's pocket, not on a laptop at home.

## What was built during the hackathon

Everything in the repository, from the first commit on Dec 12, 2026, starting from Solana Mobile's `expo-kit-minimal` template:

- the Android app (Today, Check a deal with share intake, Witness with live verdicts, the impostor report, the signed and anchored receipt, the on-phone deal history, Spanish and English, the brand kit);
- the CoinGecko proxy on Vercel, with caching, validation and a judge mode that simulates the payer on devnet;
- devnet scripts for the demo payer and the impostor token;
- tests and CI: 276 app tests and 85 proxy tests.

## What's next

- Test on a real Seeker device (everything so far ran on an emulator with Fake Wallet).
- Mainnet, after an audit of the transfer checks.
- `.skr` names, onboarding and an image share card.
- More local sources for the fair range where CoinGecko lists few local exchanges.

## Links

- Repository: https://github.com/EstebanAnez/testigo
- Release (APK): https://github.com/EstebanAnez/testigo/releases/latest (v1.2.1)
- Demo video: https://youtu.be/mo7wvjigmIk
- Hosted proxy health: https://testigo-proxy.vercel.app/health
