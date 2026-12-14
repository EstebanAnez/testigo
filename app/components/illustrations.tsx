import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg'
import { palettes, useTheme, type Palette, type Scheme } from '@/constants/theme'
import type { HalvesState } from '@/features/brand/halves-motion'
import { HalvesMark, LEFT_HALF, RIGHT_HALF } from './halves-mark'

/**
 * Spot illustrations from the brand kit (illustrations/*.svg, 240 × 240 viewBox), drawn with
 * react-native-svg and themed. 160 px on full screens, 96 px in cards. The four built from the halves
 * (real-dollars, fake-token, short-amount, waiting) draw them with HalvesMark, so they can move.
 */
export type IllustrationName =
  | 'real-dollars'
  | 'fake-token'
  | 'short-amount'
  | 'waiting'
  | 'no-deals'
  | 'offline'
  | 'receipt'
  | 'fair-price'
  | 'witness-qr'

/** The halves joined with no seam, as drawn on the brand-blue chip (icon, splash). */
const LEFT_JOINED = 'M126 100 H256.0 V378 L190 436 V212 H126 A34 34 0 0 1 92 178 V134 A34 34 0 0 1 126 100Z'
const RIGHT_JOINED = 'M256.0 100 H386 A34 34 0 0 1 420 134 V178 A34 34 0 0 1 386 212 H322 V436 L256.0 378Z'

/** Mark placement inside the 240 box: centre (cx, cy), scale 0.36 of the 512 mark. */
const MARK_SCALE = 0.36
const markAt = (cx: number, cy: number, scale = MARK_SCALE) => `translate(${cx} ${cy}) scale(${scale}) translate(-256 -268)`

const HALVES_ART: Partial<Record<IllustrationName, { state: HalvesState; cx: number; cy: number }>> = {
  'fake-token': { cx: 118, cy: 116, state: 'miss' },
  'real-dollars': { cx: 120, cy: 118, state: 'join' },
  'short-amount': { cx: 120, cy: 118, state: 'short' },
  waiting: { cx: 120, cy: 118, state: 'waiting' },
}

export interface IllustrationMotion {
  /** Changing it replays the halves; undefined shows the resting frame. */
  playKey?: string | number
  onSettled?: () => void
  haptics?: boolean
  /** Keep the halves hidden until the first play. */
  waitForPlay?: boolean
}

/** `scheme` forces one palette, e.g. dark art on the always-dark Witness screen. */
export function Illustration({
  name,
  size,
  motion,
  scheme,
  testID,
}: {
  name: IllustrationName
  size: number
  motion?: IllustrationMotion
  scheme?: Scheme
  testID?: string
}) {
  const theme = useTheme()
  const c = scheme ? palettes[scheme] : theme.c
  const k = size / 240
  const halves = HALVES_ART[name]
  const layers = LAYERS[name](c)
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.box, { height: size, width: size }]}
      testID={testID ?? `illustration-${name}`}
    >
      <Svg height={size} style={StyleSheet.absoluteFill} viewBox="0 0 240 240" width={size}>
        {layers.under}
      </Svg>
      {halves ? (
        <View style={[styles.mark, { left: (halves.cx - 256 * MARK_SCALE) * k, top: (halves.cy - 268 * MARK_SCALE) * k }]}>
          <HalvesMark
            colors={{ left: c.markLeft, right: c.markRight }}
            haptics={motion?.haptics}
            onSettled={motion?.onSettled}
            playKey={motion?.playKey}
            size={512 * MARK_SCALE * k}
            state={halves.state}
            waitForPlay={motion?.waitForPlay}
          />
        </View>
      ) : null}
      {layers.over ? (
        <Svg height={size} style={StyleSheet.absoluteFill} viewBox="0 0 240 240" width={size}>
          {layers.over}
        </Svg>
      ) : null}
    </View>
  )
}

const shadow = (c: Palette) => <Ellipse cx={120} cy={204} fill={c.artShadow} rx={78} ry={10} />

const LAYERS: Record<IllustrationName, (c: Palette) => { under: ReactNode; over?: ReactNode }> = {
  'real-dollars': (c) => ({
    over: (
      <>
        <Circle cx={176} cy={168} fill={c.artVerified} r={30} />
        <Path d="M163 169 L172 178 L190 158" fill="none" stroke={c.artOnBadge} strokeLinecap="round" strokeLinejoin="round" strokeWidth={7} />
      </>
    ),
    under: (
      <>
        {shadow(c)}
        <Circle cx={120} cy={112} fill={c.artTintBrand} r={86} />
      </>
    ),
  }),
  'fake-token': (c) => ({
    over: (
      <>
        <Polygon fill={c.artDanger} points="203.7,179.5 187.5,195.7 164.5,195.7 148.3,179.5 148.3,156.5 164.5,140.3 187.5,140.3 203.7,156.5" />
        <Path d="M166.1 158.1 L185.9 177.9 M185.9 158.1 L166.1 177.9" stroke={c.artOnBadge} strokeLinecap="round" strokeWidth={7} />
      </>
    ),
    under: (
      <>
        {shadow(c)}
        <Circle cx={120} cy={112} fill={c.artTintDanger} r={86} />
        {/* The coral copy behind: what was promised, offset from what arrived. */}
        <G transform={markAt(128, 126)}>
          <Path d={LEFT_HALF} fill={c.artCoral} />
          <Path d={RIGHT_HALF} fill={c.artCoral} />
        </G>
      </>
    ),
  }),
  'short-amount': (c) => ({
    over: (
      <>
        <Path d="M176 140.3 L209.48 194.3 H142.52Z" fill={c.artCaution} stroke={c.artCaution} strokeLinejoin="round" strokeWidth={8} />
        <Path d="M176 160 V176" stroke={c.artOnCaution} strokeLinecap="round" strokeWidth={7} />
        <Circle cx={176} cy={187} fill={c.artOnCaution} r={4} />
      </>
    ),
    under: (
      <>
        {shadow(c)}
        <Circle cx={120} cy={112} fill={c.artTintCaution} r={86} />
      </>
    ),
  }),
  waiting: (c) => ({
    over: <Path d="M104 196 H136" stroke={c.brand} strokeDasharray="2 10" strokeLinecap="round" strokeWidth={6} />,
    under: (
      <>
        {shadow(c)}
        <Circle cx={120} cy={112} fill={c.artTintBrand} r={86} />
      </>
    ),
  }),
  'no-deals': (c) => ({
    under: (
      <>
        {shadow(c)}
        <G transform={markAt(120, 118)}>
          <Path d={LEFT_JOINED} fill="none" stroke={c.artNeutralLine} strokeDasharray="28 24" strokeLinejoin="round" strokeWidth={14} />
          <Path d={RIGHT_JOINED} fill="none" stroke={c.artNeutralLine} strokeDasharray="28 24" strokeLinejoin="round" strokeWidth={14} />
        </G>
        <Circle cx={180} cy={60} fill={c.brandSolid} r={16} />
        <Path d="M180 52 V68 M172 60 H188" stroke={c.artOnBadge} strokeLinecap="round" strokeWidth={5} />
      </>
    ),
  }),
  offline: (c) => ({
    under: (
      <>
        {shadow(c)}
        <Circle cx={120} cy={112} fill={c.artTintNeutral} r={86} />
        <G transform="translate(-12 0)">
          <G transform={markAt(120, 118)}>
            <Path d={LEFT_HALF} fill={c.artNeutralHalf} />
          </G>
        </G>
        <G transform="translate(14 8) rotate(8 120 118)">
          <G transform={markAt(120, 118)}>
            <Path d={RIGHT_HALF} fill={c.artNeutralHalf} />
          </G>
        </G>
        <Path d="M60 52 L180 182" stroke={c.artNeutralLine} strokeLinecap="round" strokeWidth={6} />
      </>
    ),
  }),
  receipt: (c) => ({
    under: (
      <>
        <Path
          d="M40 32 Q40 24 48 24 H192 Q200 24 200 32 V200 L192 210 L184 200 L176 210 L168 200 L160 210 L152 200 L144 210 L136 200 L128 210 L120 200 L112 210 L104 200 L96 210 L88 200 L80 210 L72 200 L64 210 L56 200 L48 210 L40 200 Z"
          fill={c.artCard}
          stroke={c.artLine}
          strokeWidth={2}
        />
        <Rect fill={c.artInk} height={10} rx={5} width={80} x={60} y={48} />
        <Rect fill={c.artLine} height={8} rx={4} width={120} x={60} y={70} />
        <Rect fill={c.artLine} height={8} rx={4} width={100} x={60} y={88} />
        <Rect fill={c.artLine} height={8} rx={4} width={110} x={60} y={106} />
        <Path d="M62 160 q12 -18 22 0 t22 -4" fill="none" stroke={c.brand} strokeLinecap="round" strokeWidth={4} />
        <Path d="M62 178 H112" stroke={c.artLine} strokeWidth={3} />
        <Circle cx={160} cy={160} fill={c.artTintBrand} r={28} />
        <G transform={markAt(160, 163, 0.11)}>
          <Path d={LEFT_HALF} fill={c.markLeft} />
          <Path d={RIGHT_HALF} fill={c.markRight} />
        </G>
      </>
    ),
  }),
  'fair-price': (c) => ({
    under: (
      <>
        {shadow(c)}
        <Rect fill={c.artCard} height={92} rx={16} stroke={c.artLine} strokeWidth={2} width={184} x={28} y={70} />
        <Rect fill={c.artInk} height={10} rx={5} width={64} x={44} y={88} />
        <Rect fill={c.artLine} height={8} rx={4} width={40} x={44} y={106} />
        <Rect fill={c.artLine} height={10} rx={5} width={152} x={44} y={132} />
        <Rect fill={c.artVerified} height={10} rx={5} width={64} x={92} y={132} />
        <Path d="M124 124 V150" stroke={c.artInk} strokeLinecap="round" strokeWidth={5} />
        <Circle cx={124} cy={124} fill={c.artInk} r={6} />
        <Circle cx={190} cy={66} fill={c.brandSolid} r={24} />
        <G transform={markAt(190, 68, 0.085)}>
          <Path d={LEFT_JOINED} fill={c.markOnBrandLeft} />
          <Path d={RIGHT_JOINED} fill={c.markOnBrandRight} />
        </G>
      </>
    ),
  }),
  'witness-qr': (c) => ({
    under: (
      <>
        {shadow(c)}
        <Rect fill={c.artCard} height={128} rx={22} stroke={c.artLine} strokeWidth={2} width={128} x={56} y={34} />
        {QR_MODULES.map(([x, y]) => (
          <Rect fill={c.artInk} height={10} key={`${x}-${y}`} rx={2} width={10} x={x} y={y} />
        ))}
        <Rect fill={c.brandSolid} height={36} rx={9} width={36} x={102} y={80} />
        <G transform={markAt(120, 99, 0.075)}>
          <Path d={LEFT_JOINED} fill={c.markOnBrandLeft} />
          <Path d={RIGHT_JOINED} fill={c.markOnBrandRight} />
        </G>
        <Path d="M36 186 H204" stroke={c.brand} strokeDasharray="1 12" strokeLinecap="round" strokeWidth={5} />
      </>
    ),
  }),
}

/** Module positions from illustrations/witness-qr.svg. */
const QR_MODULES: readonly (readonly [number, number])[] = [
  [92, 58], [106, 58], [134, 58], [148, 58],
  [78, 72], [92, 72], [120, 72], [134, 72],
  [78, 86], [106, 86], [120, 86], [148, 86],
  [92, 100], [106, 100], [134, 100], [148, 100],
  [78, 114], [92, 114], [120, 114], [134, 114],
  [78, 128], [106, 128], [120, 128], [148, 128],
]

const styles = StyleSheet.create({
  box: { alignSelf: 'center' },
  mark: { position: 'absolute' },
})
