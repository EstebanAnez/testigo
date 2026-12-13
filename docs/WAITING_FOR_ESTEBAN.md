# Waiting for Esteban

Things only you can do, in the order to do them. Each has exact clicks. Tick them off as you go.

## 1. Get devnet SOL for the demo payer (unblocks every on-chain step)

The public devnet RPC no longer gives SOL: it answers "The RPC faucet is closed on this cluster. Request test SOL at https://faucet.solana.com". Scripts cannot do this for you.

1. Open https://faucet.solana.com in your browser.
2. Click **Sign in with GitHub** (top right) if offered; signed-in users get larger amounts.
3. In **Wallet Address** paste the demo payer's public key:
   `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`
4. Network: **Devnet**. Amount: the largest offered (5 SOL if available).
5. Click **Confirm Airdrop** and wait for the green success message. If it allows a second request, repeat once.
6. Tell the next session "payer funded". The scripts then move a little SOL from the payer to the emulator's Fake Wallet account, create the impostor token and run the transfer spike.

## 2. Get devnet USDC for the demo payer

1. Open https://faucet.circle.com in your browser.
2. Choose **USDC**, network **Solana Devnet**.
3. Paste the same address: `3ZPcyyc13G3gUyRbJgFhiLEecAWR7Z9hgk64Thbn3bBy`
4. Click **Send 20 USDC**. (Limit: one request per 2 hours; a second request later is welcome.)

## 3. Deploy the proxy to Vercel (unblocks live data in the release APK)

The release APK cannot reach the local proxy (Android blocks plain `http://` in release builds), so judges need the Vercel URL.

1. In VS Code, open a terminal: menu **Terminal → New Terminal**.
2. Run:
   ```powershell
   cd proxy
   npx vercel login
   ```
   Choose **Continue with GitHub** (or email), and finish the sign-in in the browser tab that opens. Come back to the terminal when it says "Success".
3. Run:
   ```powershell
   npx vercel link
   ```
   Answer: **Set up "~\Documents\Testigo\proxy"?** → `y`. **Which scope?** → your personal account. **Link to existing project?** → `n`. **Project name?** → `testigo-proxy`. **In which directory is your code located?** → `./` (press Enter).
4. Add the key as an environment variable without pasting it in chat:
   ```powershell
   npx vercel env add COINGECKO_API_KEY production
   ```
   When it asks **What's the value of COINGECKO_API_KEY?**, paste your key and press Enter. If it asks whether it is sensitive, answer `y`.
5. Deploy:
   ```powershell
   npx vercel deploy --prod
   ```
   Copy the **Production** URL it prints (for example `https://testigo-proxy.vercel.app`).
6. Check it: open `<that URL>/health` in a browser. You should see `"keyConfigured":true`.
7. If the URL is not exactly `https://testigo-proxy.vercel.app`, tell the next session the real URL (it goes into `app/constants/app-config.ts` as `DEFAULT_PROXY_URL`).

## 4. Fully quit VS Code once (cosmetic)

Your user PATH is set correctly in Windows, but VS Code's terminals still start with the old PATH because a VS Code process kept running across the restart. Close every VS Code window, check the system tray (bottom right, near the clock) for a VS Code icon and quit it, then reopen. After that, `adb`, `emulator`, `sdkmanager` and `java` work in any new terminal without extra setup.

## 5. Optional: free disk space

Free space is about 20 GB after the emulator and first build. The Android 37 **Play Store** system image is not used (the emulator uses Android 36 Google APIs). To remove it: Android Studio → **More Actions → SDK Manager** → **SDK Platforms** tab → tick **Show Package Details** (bottom right) → under **Android 17.0** untick **Google Play Intel x86_64 Atom System Image** → **Apply** → **OK**.

## 6. Back up the release signing key (5 minutes, important before any dApp Store release)

Tonight I created the release keystore for Testigo, outside the repo:

- Keystore: `C:\Users\esteb\.testigo-keys\testigo-release.jks` (alias `testigo`)
- Passwords: `C:\Users\esteb\.testigo-keys\keystore.properties` (random, never printed or committed)

If this folder is lost, the dApp Store will not accept updates signed with a new key. To back it up:

1. Press **Win + E**, paste `%USERPROFILE%\.testigo-keys` in the address bar, press Enter.
2. Select both files, right-click → **Compress to → ZIP file**.
3. Move the ZIP to a password manager attachment or an encrypted USB drive. Do not put it in the repo, email or a public cloud folder.

The release build reads that file automatically (plugin `app/plugins/with-release-signing.js`). On a machine without it, release builds fall back to the debug key.
