# Testigo: 3-minute demo video

Beat-by-beat outline. Record on the `testigo_pixel` emulator (Fake Wallet installed, judge mode on) with the built-in screen recorder:

```powershell
adb shell screenrecord --bit-rate 8000000 /sdcard/clip.mp4    # Ctrl+C to stop (3 minutes max per clip)
adb pull /sdcard/clip.mp4 docs\video\<clip-name>.mp4
```

Record the Spanish UI (the audience the app is for) with English subtitles, or the English UI. Keep each clip short and cut on the beats below.

| Time | Beat | On screen | Voice-over (short) | Clip |
| --- | --- | --- | --- | --- |
| 0:00–0:20 | **Hook: the scam** | Title card, then a chat message "vendo 200 USDT a 1300, pago ya" | "In Argentina and Bolivia people buy dollars from strangers on WhatsApp. Three classic scams: a rate too good to be true, a fake 'USDT' token, and a payment that comes up short. Testigo is the witness." | none (title card) |
| 0:20–0:45 | **Today** | Today tab in ARS: fair range, CoinGecko price, local exchanges, 30-day chart, attribution | "First, what's fair right now: CoinGecko's aggregated price is the anchor, local exchanges are evidence, and the range widens when few exchanges report." | `01-today.mp4` |
| 0:45–1:15 | **Check a deal catches a too-good offer** | Share the chat text into Testigo; Check a deal fills in; **Too good to be true** and the scam warning | "Share the offer straight from the chat. Testigo reads it and says: too good to be true. That's the moment to ask for a witness." | `02-check-too-good.mp4` |
| 1:15–2:05 | **Witness catches the fake token** | **Witness this deal**; full-screen QR with amount and token in large text; judge button **Simulate scammer (fake USDT)**; **Fake token ⛔**; impostor report: same name "Tether USD", different mint, "Not tracked by CoinGecko", real USDT verified data, the mainnet lookalike sample | "The buyer pays to this Solana Pay QR. Testigo watches the chain, not a screenshot. The token says 'Tether USD', but the mint is wrong. CoinGecko doesn't track it; real USDT has millions of holders. A real lookalike exists on mainnet today, trading near a dollar: price proves nothing, the mint does." | `03-witness-fake.mp4` |
| 2:05–2:25 | **Short payment** (fast) | **New request**; **Simulate short payment**; **Short amount ⚠️**, expected 1 vs received 0.8 | "And if they send less: expected one, received zero point eight." | `04-witness-short.mp4` |
| 2:25–2:50 | **Real dollars and the receipt** | **New request**; **Simulate honest buyer**; **Real dollars ✓**; **Create a signed receipt**; sign in Fake Wallet; demo counterparty signature; anchor memo; both ✓; explorer link; **Share receipt** | "Real dollars, confirmed. Both sides sign the deal's hash with their wallets, and the hash is anchored on Solana devnet: a receipt anyone can verify." | `05-witness-real-receipt.mp4` |
| 2:50–3:00 | **Close** | Title card: "Testigo · CoinGecko API + Solana Mobile (Seeker Connect, Solana Pay) · devnet demo, test tokens are worthless" and the repo URL | "Testigo. The witness for person-to-person dollar deals." | none |

## Clips to record, in order

1. `01-today.mp4`: Today in ARS, switch to BRL and back, scroll to local exchanges and the chart.
2. `02-check-too-good.mp4`: share `vendo 200 USDT a 1300` from a notes or messaging app to Testigo (or paste it), show the verdict and the scam card.
3. `03-witness-fake.mp4`: from the scam card, **Witness this deal** (connect Fake Wallet if asked), QR, **Simulate scammer**, verdict, scroll the impostor report slowly. The amount must be 50 or less for judge mode, so use an offer like `vendo 20 USDT a 1300` for the recording.
4. `04-witness-short.mp4`: **New request**, **Simulate short payment**, verdict.
5. `05-witness-real-receipt.mp4`: **New request**, **Simulate honest buyer**, verdict, then the receipt: sign, demo counterparty, anchor, share.

## Before recording

- Proxy live on Vercel with `demoConfigured: true`, payer funded with SOL and USDC, impostor mint created (WAITING 1 to 4).
- Fresh install, so the auto-fund line shows once ("Added 0.02 devnet SOL…").
- Use the release APK (a development build shows a floating dev-menu button).
- Clean status bar clock: `adb shell settings put global sysui_demo_allowed 1`, then `adb shell am broadcast -a com.android.systemui.demo -e command enter` and `adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 1200`.
