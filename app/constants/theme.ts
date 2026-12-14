import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native'

/**
 * Design tokens. This is the only file with color values: everything else reads a palette.
 * Light is the default; the app follows the device theme.
 */
const light = {
  paper: '#F7F5F0',
  card: '#FFFFFF',
  ink: '#0D1B2A',
  /** Secondary text. Never for amounts. */
  inkMuted: '#4A5868',
  hairline: '#DAD6CC',
  controlBorder: '#8A93A0',
  /** Primary buttons, links and focus. Never a status. */
  brand: '#2346E8',
  onBrand: '#FFFFFF',
  brandTint: '#DCE4FF',
  deep: '#0D1B2A',
  verified: '#0B7A4B',
  verifiedBg: '#E3F4EC',
  verifiedFill: '#0B7A4B',
  onVerifiedFill: '#FFFFFF',
  caution: '#8A5300',
  cautionBg: '#FFF1D6',
  cautionFill: '#F5B84A',
  /** Caution fill takes ink text only. */
  onCautionFill: '#0D1B2A',
  danger: '#B3261E',
  dangerBg: '#FDE7E5',
  dangerFill: '#8F1D17',
  onDangerFill: '#FFFFFF',
  /** Text on the deep Witness background. */
  onDeep: '#FFFFFF',
  onDeepMuted: '#C9D2DD',
  /** The QR stays black on white in both themes so every scanner reads it. */
  qrTile: '#FFFFFF',
  qrModule: '#000000',
  scrim: 'rgba(13, 27, 42, 0.5)',
  /** The two halves of the mark (light mark: brand + ink). Never recolor a half as a status. */
  markLeft: '#2346E8',
  markRight: '#0D1B2A',
  /** Splash, adaptive icon and the mark chip: brand blue in both themes, cream and ink halves. */
  brandSolid: '#2346E8',
  markOnBrandLeft: '#F7F5F0',
  markOnBrandRight: '#0D1B2A',
  /** Spot illustrations (brand kit v1.1). */
  artShadow: 'rgba(13, 27, 42, 0.08)',
  artCard: '#FFFFFF',
  artLine: '#DAD6CC',
  artInk: '#0D1B2A',
  artTintBrand: '#DCE4FF',
  artTintDanger: '#FDE7E5',
  artTintCaution: '#FFF1D6',
  artTintNeutral: '#EEF1F5',
  artNeutralHalf: '#A9B4C2',
  artNeutralLine: '#4A5868',
  artCoral: '#FF5A4E',
  artVerified: '#0B7A4B',
  artDanger: '#B3261E',
  artCaution: '#F5B84A',
  artOnCaution: '#0D1B2A',
  artOnBadge: '#FFFFFF',
  /** Ribbon pattern: on paper, and on the deep Witness background. */
  ribbon: 'rgba(35, 70, 232, 0.07)',
  ribbonDeep: 'rgba(142, 166, 255, 0.10)',
}

export type Palette = typeof light

const dark: Palette = {
  paper: '#0D1420',
  card: '#152033',
  ink: '#EEF1F5',
  inkMuted: '#A9B4C2',
  hairline: '#26344A',
  controlBorder: '#5C6B80',
  brand: '#8EA6FF',
  onBrand: '#0D1420',
  brandTint: '#1C2A55',
  deep: '#060A12',
  verified: '#4ED39A',
  verifiedBg: '#0F2A20',
  verifiedFill: '#0B7A4B',
  onVerifiedFill: '#FFFFFF',
  caution: '#F5B84A',
  cautionBg: '#2E2410',
  cautionFill: '#F5B84A',
  onCautionFill: '#0D1B2A',
  danger: '#FF8A80',
  dangerBg: '#331616',
  dangerFill: '#8F1D17',
  onDangerFill: '#FFFFFF',
  onDeep: '#FFFFFF',
  onDeepMuted: '#C9D2DD',
  qrTile: '#FFFFFF',
  qrModule: '#000000',
  scrim: 'rgba(0, 0, 0, 0.6)',
  markLeft: '#F7F5F0',
  markRight: '#8EA6FF',
  brandSolid: '#2346E8',
  markOnBrandLeft: '#F7F5F0',
  markOnBrandRight: '#0D1B2A',
  artShadow: 'rgba(0, 0, 0, 0.3)',
  artCard: '#152033',
  artLine: '#26344A',
  artInk: '#EEF1F5',
  artTintBrand: '#1C2A55',
  artTintDanger: '#331616',
  artTintCaution: '#2E2410',
  artTintNeutral: '#1A2536',
  artNeutralHalf: '#5C6B80',
  artNeutralLine: '#A9B4C2',
  artCoral: '#FF5A4E',
  artVerified: '#0B7A4B',
  artDanger: '#B3261E',
  artCaution: '#F5B84A',
  artOnCaution: '#0D1B2A',
  artOnBadge: '#FFFFFF',
  ribbon: 'rgba(142, 166, 255, 0.10)',
  ribbonDeep: 'rgba(142, 166, 255, 0.10)',
}

export const palettes = { dark, light } as const
export type Scheme = keyof typeof palettes

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }
/** 16 side margins, 24 between cards. */
export const layout = { margin: space.lg, gap: space.xl }
export const radius = { chip: 8, input: 8, button: 14, card: 14, verdict: 24, sheet: 24, qr: 24, pill: 999 }

/** Minimum touch target (48 dp) and primary button height (56 dp). */
export const TOUCH = 48
export const PRIMARY_HEIGHT = 56

/** Font files embedded by the expo-font config plugin; on Android the family is the file name. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
}

const tabular: TextStyle['fontVariant'] = ['tabular-nums']

/** Type scale (size/line height, family). Amounts, rates and percentages use tabular figures. */
export const type = {
  verdict: { fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 44 },
  amountXl: { fontFamily: fonts.bold, fontSize: 48, fontVariant: tabular, lineHeight: 52 },
  amount: { fontFamily: fonts.bold, fontSize: 28, fontVariant: tabular, lineHeight: 34 },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 25 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  address: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 22 },
  addressBold: { fontFamily: fonts.monoBold, fontSize: 15, lineHeight: 22 },
  /** Add to any style that shows a number. */
  numeric: { fontVariant: tabular },
} satisfies Record<string, TextStyle>

export function useScheme(): Scheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light'
}

export function useTheme() {
  const scheme = useScheme()
  return { c: palettes[scheme], scheme }
}

/** Themed StyleSheet: built once per scheme, then reused. */
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle }

export function makeStyles<T extends NamedStyles<T>>(factory: (c: Palette) => T) {
  const cache: Partial<Record<Scheme, T>> = {}
  return function useStyles(): T {
    const scheme = useScheme()
    return (cache[scheme] ??= StyleSheet.create(factory(palettes[scheme])))
  }
}

export type StatusTone = 'verified' | 'caution' | 'danger'

/** Fill and text colors for a status, per the spec: caution fill takes ink text only. */
export function statusColors(c: Palette, tone: StatusTone) {
  if (tone === 'verified') return { bg: c.verifiedBg, fill: c.verifiedFill, onFill: c.onVerifiedFill, text: c.verified }
  if (tone === 'caution') return { bg: c.cautionBg, fill: c.cautionFill, onFill: c.onCautionFill, text: c.caution }
  return { bg: c.dangerBg, fill: c.dangerFill, onFill: c.onDangerFill, text: c.danger }
}
