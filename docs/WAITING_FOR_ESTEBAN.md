# Waiting for Esteban

Things only you can do, in the order to do them. Checked live on 2026-12-14 at 23:53 Central, after the v1.2.0 run.

| Item | Status when checked |
| --- | --- |
| Demo wallet | 9.68 devnet SOL and 13.7 devnet USDC: about 7 full judge runs |
| Proxy on Vercel | Up to date, including `/sgt/:address` |
| GitHub release `v1.1.1` | Published, Latest |
| GitHub release `v1.2.0` | **Draft** (step 1) |

## 1. Review and publish v1.2.0

1. Open https://github.com/EstebanAnez/testigo/releases.
2. Open the draft **Testigo v1.2.0**, read the notes, and check that `testigo-1.2.0.apk` is attached.
3. Tick **Set as the latest release** and click **Publish release**.

Publish it before sending judges to the README: the README describes v1.2.0, and its download link goes to the latest published release.

## 2. Cut the demo video and add its link

1. Cut it from the clips in `docs/video-clips/v2/` (on this PC only, not committed). `CLIPS.md` there lists every length and key second.
2. Replace the **Demo video** line at the top of `README.md` (look for `VIDEO_LINK`), and the same line at the end of `docs/SUBMISSION.md`.

The clips were recorded on v1.1.1, so they do not show Your deals, the Seeker Genesis Token line, or the CoinGecko credit right under the Check a deal verdict.

## 3. Submit before Dec 15, 5:59 PM Central

Paste the answers from `docs/SUBMISSION.md` into the form.

## 4. Keep the demo wallet topped up while judges test

Follow [docs/JUDGE_MODE_OPS.md](JUDGE_MODE_OPS.md). Each full judge run spends 1.8 USDC.

## 5. Only if you want the Solana dApp Store listing (not needed for the hackathon)

Follow [docs/dapp-store/SUBMIT.md](dapp-store/SUBMIT.md). It needs an identity check, a terms of use page that does not exist yet, and about 0.2 mainnet SOL (real money).
