# Testigo brand kit (v1.1)

Brand idea: **"Las dos mitades" (the two halves).** The logo is a T made of two halves that only form the letter when they match, like a deal that is only real when both sides line up. The stem ends in a ribbon notch, like the ribbon on a certificate.

Personality: the calm friend who knows the numbers. Sincere first, competent second. Never hype, never alarmist.

## Folders

| Folder | Contents |
| --- | --- |
| `logo/` | App icon (rounded, square, 1024), Android adaptive layers (foreground, background, monochrome), splash icon, notification icon, mark for light and dark, wordmarks. SVG source + PNG. |
| `illustrations/` | 9 spot illustrations built from the two halves (240 × 240 viewBox): real-dollars, fake-token, short-amount, waiting, no-deals, offline, receipt, fair-price, witness-qr. |
| `pattern/` | `ribbon-tile` (light) and `ribbon-tile-dark`, a faint 48 px repeating texture. |
| `store/` | dApp Store banner 1200 × 600 and a 1024 × 500 feature graphic. |

## Where each file goes (Expo)

- `icon`: `logo/testigo-icon-1024.png`
- `android.adaptiveIcon.foregroundImage`: `logo/adaptive-foreground.png`
- `android.adaptiveIcon.backgroundColor`: `#2346E8`
- `android.adaptiveIcon.monochromeImage`: `logo/adaptive-monochrome.png` (Android 13+ themed icons)
- Splash (`expo-splash-screen` config plugin): image `logo/splash-icon.png`, background `#2346E8` in both light and dark
- Notification icon (only if the app sends notifications): `logo/notification-icon.png`, color `#2346E8`
- dApp Store icon: `logo/testigo-icon-square.png` (512, no transparency); banner: `store/dapp-banner-1200x600.png`
- README header: `logo/testigo-wordmark.svg` (light) and `logo/testigo-wordmark-dark.svg`

## Illustrations: where they appear

| File | Screen |
| --- | --- |
| `real-dollars` | Real dollars verdict, Fair verdict |
| `fake-token` | Fake token verdict, Too good to be true verdict |
| `short-amount` | Short amount verdict, Expensive verdict |
| `waiting` | Witness screen while watching the chain (under the QR or in the status area) |
| `no-deals` | Empty receipts / history list, with "Tu primer trato aparecerá aquí" and a button to check a deal |
| `offline` | No connection state, with a retry button |
| `receipt` | Receipt screen header and the share card |
| `fair-price` | Onboarding screen 1 and the Today empty or loading state |
| `witness-qr` | Onboarding screen 2 and the Witness intro |

Render SVGs with `react-native-svg` (via `react-native-svg-transformer` or inline components); 160 px on full screens, 96 px in cards. Every empty state = illustration + one-line headline saying why + one next-step button.

## Motion ("the two halves")

- **Join** (Real dollars, Fair, splash): halves slide in from left and right and lock into the T, 240 ms, soft spring; light haptic.
- **Miss** (Fake token, Too good to be true): right half overshoots 8 px and stays offset with the coral copy behind; heavy haptic.
- **Short** (Short amount, Expensive): right half stops short; two light haptics.
- **Waiting**: halves breathe 6 px toward each other, 1.2 s loop, the only loop in the app.
- Verdict text fades and scales in 200 ms after the halves settle. With reduced motion on: 150 ms cross-fade only, haptics stay.

Build the animated mark as one component (`<HalvesMark state="join|miss|short|waiting" />`) from the two paths in `logo/testigo-mark-light.svg`, with react-native-reanimated if the template already includes it, otherwise the Animated API.

## Rules

- Keep the two halves visibly different (two colours, or a seam). Never merge them, never recolour a half as a status.
- Status colours appear only with their shapes: circle-check, triangle, octagon.
- The ribbon pattern goes only behind the Witness QR frame, on the Receipt and in store graphics.
- Clear space around the mark = the stem width; minimum size 20 px.
