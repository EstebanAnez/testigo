# Morning report: 2026-12-14 overnight session

Release **v1.1.0** is a **draft** on GitHub with `testigo-1.1.0.apk` attached (signed CN=Testigo, versionCode 2). Nothing was published, force-pushed or rewritten; no `.env` was touched. CI is green on `main` (last run on `ddc30c9`).

## Status of each item

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Wallet handoff reliability | **Works, with one limit** | Cause: Android froze Testigo as a cached app while the wallet was in front and destroyed its sockets (logcat `freezing … com.estebananez.testigo`, then `Destroyed live tcp sockets`), which the SDK reports as "Connection lost". Fix: a short foreground service for each wallet call, one automatic retry, then "Try again" that keeps the deal. Verified: connect approved after 84 s and after 30 s (debug and release), signMessage after 30 s with a detour to Home (debug) and after 30 s on the release, signMessage with the screen locked 30 s (debug), Witness connect after 30 s (release). **Limit:** the memo transaction expires about 35 s after it is built, and Fake Wallet asks twice, so two 30 s waits ended in "Try again" on the release (both attempts expired); tapping Try again with normal approvals anchored it (memo `5jLq…H9s`, finalized, hash matches). See WAITING 4. |
| 2 | QR screen layout | **Works** | "Esperando el pago…" sits whole beside the mark, clear of the dotted line and the gesture bar, at 1080×2400 and at 360×640 dp with font scale 2.0, EN and ES (steps stack vertically there). `docs/evidence/brand/after-qr-es-*.png`, `docs/video-clips/stills/03-witness-qr.png`. |
| 3 | Speed of the judge path | **Partly works** | Live prices 9 s after starting a clean install (3 s of it installing). The Today requests now start at launch and stall out after 8 s, but measured back to back, cold start to live prices was 4.6 to 6.5 s before and 4.2 to 8.7 s after: no measurable change on this emulator. The 29 s seen earlier included the install. Target under 10 s: met. |
| 4 | Judge mode resilience | **Partly works** | `/health` and `/demo/info` report payer SOL, USDC and `low` (live on the local proxy); devnet RPC fallback to `devnet.rpcpool.com` in proxy and app (tests; endpoint checked by hand); 40 parallel requests all 200 locally; `docs/JUDGE_MODE_OPS.md` written. **Not done:** the hosted proxy was not redeployed (the deploy command was blocked without you), so production `/health` has no balances yet and the in-app low-balance warning was never seen on screen. WAITING 1. |
| 5 | Demo video raw clips | **Works** | 11 clips and 12 stills in `docs/video-clips/` (gitignored), list below. Clip 7 (Receipt) is in three parts; the signMessage step itself was not recorded. |
| 6 | README for judges | **Works** | Two-sentence intro, four screenshots, "Judge it in a few minutes" with tonight's measured times, "What to look for", CoinGecko and Solana Mobile sections; only verified claims, with the memo limit stated. |
| 7 | Submission draft | **Works** | `docs/SUBMISSION.md`. Add the video link. |
| 8 | `.skr` names | **Not done** | Skipped on purpose: it was conditional on 1 to 7 being green, and items 3 and 4 are partial. |

## Timings (release APK, wiped Android 16 emulator, hosted proxy)

| Step | Before (earlier release runs) | After (v1.1.0 tonight) |
| --- | --- | --- |
| Install start → Today with live prices | 15 s (2026-12-13), 29 s in the earlier brand-kit run | 9 s |
| Cold start → live prices | 4.6 to 6.5 s (old release, measured back to back tonight) | 4.2 to 8.7 s (median about 5 s) |
| Honest buyer → *Real dollars* | about 6 s | 4.6 s |
| Short payment → *Short amount* | 8 s | 5.2 s |
| Scammer → *Fake token* | 8 s | under 10 s (not timed precisely) |
| Receipt memo with quick approvals | about 1 min (2 "Connection lost" retries) | about 25 s, no retries |

## Clips (`docs/video-clips/`, 1080 × 2400, demo-mode status bar)

| File | Duration |
| --- | --- |
| `01-open-to-today.mp4` | 12.2 s |
| `02-share-offer-to-too-good.mp4` | 19.6 s |
| `03-witness-qr-breathing.mp4` | 15.6 s |
| `04-scammer-fake-token-why.mp4` | 21.1 s |
| `05-honest-real-dollars.mp4` | 12.2 s |
| `06-short-payment.mp4` | 11.7 s |
| `07a-receipt-retry-anchored.mp4` | 26.4 s |
| `07b-receipt-open-explorer.mp4` | 16.6 s |
| `07c-explorer-memo-scroll.mp4` | 8.2 s |
| `08-scammer-fake-token-en.mp4` | 20.0 s |
| `08b-scammer-why-en.mp4` | 7.3 s |

Stills (`docs/video-clips/stills/`): `01-today-live`, `02-too-good-to-be-true`, `02b-too-good-details`, `03-witness-qr`, `04-fake-token`, `04b-address-mismatch`, `05-real-dollars`, `06-short-amount`, `07-receipt-anchored`, `07d-explorer-memo-hash`, `08-fake-token-en`, `08b-address-mismatch-en`.

## Waiting for you, in order

Details and exact clicks in [WAITING_FOR_ESTEBAN.md](WAITING_FOR_ESTEBAN.md).

1. Deploy the proxy: `cd proxy`, then `npx vercel deploy --prod --yes`; check `/health` shows `data.payer`.
2. Top up devnet USDC at faucet.circle.com (the wallet is low). Before topping up, glance at the judge sheet once to see the low-balance warning.
3. Review and publish the v1.1.0 draft release (and delete the old v1.0.0 draft).
4. Decide on a durable nonce for the memo (recommendation: leave it).
5. Decide how to commit the brand kit's `testigo-mark-light.svg`.
6. Record the demo video from the clips; add its link to `docs/SUBMISSION.md`.

## Demo wallet balance

`3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`: **9.83 devnet SOL, 1.9 devnet USDC** (read from the proxy at the end of the session; `low: true`). One full judge run costs 1.8 USDC, so top up before judging starts.

## Top 3 risks before submission

1. **Judges cannot install the app yet:** both releases are drafts. Publish v1.1.0 (WAITING 3).
2. **The demo wallet runs dry:** at 1.9 USDC, the second judge's honest or short payment fails (the scammer case keeps working). The hosted proxy also cannot warn about it until it is redeployed (WAITING 1 and 2).
3. **A slow judge on the receipt memo:** more than about 35 s across the two wallet prompts ends in "Try again". The deal is kept and the second try works, and the README says so, but it is the one wallet step that does not survive a minute.
