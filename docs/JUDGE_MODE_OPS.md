# Judge mode operations

Judge mode pays the three simulated payments and the 0.02 SOL fee top-up from one demo wallet on Solana devnet:
`3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`. It only ever holds worthless devnet funds.

What each judge run costs:

| Action | Paid from the demo wallet |
| --- | --- |
| Connecting an empty wallet | 0.02 devnet SOL, once per wallet |
| Simulate honest buyer | the requested amount in devnet USDC |
| Simulate short payment | 80% of the requested amount in devnet USDC |
| Simulate scammer | the impostor test token, which the demo wallet minted itself (no USDC) |

The wallet is reported **low** below 0.06 SOL or below 3 devnet USDC. When it is low, the judge sheet in the app says so in plain words, and the scammer case keeps working.

## Check and top up, in three steps

1. **Check the balance.** Open https://testigo-proxy.vercel.app/health in a browser. Look at `data.payer`: `sol`, `usdc` and `low`. If `low` is `false`, stop here. (The reading is cached for 30 seconds. `null` means devnet could not be read just then, so reload.)
2. **Add devnet USDC.** Open https://faucet.circle.com, choose **USDC** and **Solana Devnet**, paste `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy` and click **Send**. The faucet limits how often an address can ask, so repeat later if one request is not enough.
3. **Add devnet SOL, only if `sol` is under 0.06.** Open https://faucet.solana.com, pick **devnet**, paste the same address and request SOL. With the Solana CLI, `solana airdrop 1 3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy --url devnet` does the same.

Then reload `/health` after about 30 seconds and check that `low` is `false`.

## If something else breaks

- **Devnet rate limits.** The proxy and the app send devnet requests to `api.devnet.solana.com` first and repeat a request on `devnet.rpcpool.com` only when the first answers with an HTTP error (such as 429) or does not answer. Nothing needs doing.
- **`demoConfigured: false`** in `/health`: the `DEMO_PAYER_SECRET` environment variable is missing on Vercel (Project → Settings → Environment Variables). Judge mode turns itself off; the rest of the app keeps working.
- **`keyConfigured: false`**: the CoinGecko key is missing on Vercel. Prices stop updating until it is set again.
