import { PropsWithChildren, ReactNode } from 'react'
import { ActivityIndicator, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { layout, makeStyles, PRIMARY_HEIGHT, radius, space, TOUCH, type, useTheme } from '@/constants/theme'
import { Illustration, type IllustrationName } from './illustrations'

export function Card({ children, style, testID }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; testID?: string }>) {
  const styles = useStyles()
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  )
}

/** Field and section label (15/20 semibold). */
export function Label({ children }: PropsWithChildren) {
  const styles = useStyles()
  return <Text style={styles.label}>{children}</Text>
}

/** Secondary text. Never use it for amounts. */
export function Muted({ children, testID, style }: PropsWithChildren<{ testID?: string; style?: StyleProp<TextStyle> }>) {
  const styles = useStyles()
  return (
    <Text style={[styles.muted, style]} testID={testID}>
      {children}
    </Text>
  )
}

export function Body({ children, strong, testID, style }: PropsWithChildren<{ strong?: boolean; testID?: string; style?: StyleProp<TextStyle> }>) {
  const styles = useStyles()
  return (
    <Text style={[strong ? styles.bodyStrong : styles.body, style]} testID={testID}>
      {children}
    </Text>
  )
}

export function Title({ children, testID }: PropsWithChildren<{ testID?: string }>) {
  const styles = useStyles()
  return (
    <Text accessibilityRole="header" style={styles.title} testID={testID}>
      {children}
    </Text>
  )
}

/** The one primary action on a screen: brand fill, on-brand text, 56 dp. Never destructive. */
export function PrimaryButton({
  label,
  onPress,
  testID,
  disabled = false,
  busy = false,
  icon,
}: {
  label: string
  onPress: () => void
  testID?: string
  disabled?: boolean
  busy?: boolean
  icon?: ReactNode
}) {
  const styles = useStyles()
  const { c } = useTheme()
  const inactive = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.85 : disabled ? 0.45 : 1 }]}
      testID={testID}
    >
      {busy ? <ActivityIndicator color={c.onBrand} /> : icon}
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  )
}

/** Outline button with the control border. */
export function SecondaryButton({
  label,
  onPress,
  testID,
  disabled = false,
  busy = false,
  icon,
  onDeep = false,
}: {
  label: string
  onPress: () => void
  testID?: string
  disabled?: boolean
  busy?: boolean
  icon?: ReactNode
  /** Light outline for the deep Witness background. */
  onDeep?: boolean
}) {
  const styles = useStyles()
  const { c } = useTheme()
  const inactive = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondary,
        onDeep && styles.secondaryOnDeep,
        pressed && !onDeep && { backgroundColor: c.brandTint },
        pressed && onDeep && { opacity: 0.8 },
        inactive && { opacity: 0.45 },
      ]}
      testID={testID}
    >
      {busy ? <ActivityIndicator color={onDeep ? c.onDeep : c.brand} /> : icon}
      <Text style={[styles.secondaryText, onDeep && { color: c.onDeep }]}>{label}</Text>
    </Pressable>
  )
}

/** A text link in brand color with a 48 dp touch area. */
export function TextLink({ label, onPress, testID, onDeep = false }: { label: string; onPress: () => void; testID?: string; onDeep?: boolean }) {
  const styles = useStyles()
  const { c } = useTheme()
  return (
    <Text accessibilityRole="link" onPress={onPress} style={[styles.link, onDeep && { color: c.onDeep }]} testID={testID}>
      {label}
    </Text>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: string
}

/** Single choice from a few options. Each segment is a full-size touch target. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testIDPrefix,
  compact = false,
  dense = false,
}: {
  compact?: boolean
  /** Tighter side padding, so seven short labels fit on one row. */
  dense?: boolean
  options: readonly SegmentOption<T>[]
  value: T | null
  onChange: (value: T) => void
  accessibilityLabel: string
  testIDPrefix?: string
}) {
  const styles = useStyles()
  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityRole="radiogroup" style={[styles.segmented, compact && styles.segmentedCompact]}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.segment, compact && styles.segmentCompact, dense && styles.segmentDense, selected && styles.segmentSelected]}
            testID={testIDPrefix ? `${testIDPrefix}-${option.value}` : undefined}
          >
            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{option.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function StateView({
  kind,
  title,
  body,
  action,
  illustration,
}: {
  kind: 'loading' | 'error' | 'offline' | 'empty'
  title: string
  body?: string
  action?: ReactNode
  /** Brand kit empty states: illustration (96 in a card) + one-line headline + one next-step button. */
  illustration?: IllustrationName
}) {
  const styles = useStyles()
  const { c } = useTheme()
  return (
    <Card style={styles.state} testID={`state-${kind}`}>
      {illustration ? <Illustration name={illustration} size={96} /> : kind === 'loading' ? <ActivityIndicator color={c.brand} size="large" /> : null}
      <Text style={styles.stateTitle}>{title}</Text>
      {body ? <Text style={styles.stateBody}>{body}</Text> : null}
      {action}
    </Card>
  )
}

/** Inline message. Info uses the brand tint; warning and danger use the status backgrounds. */
export function Banner({ children, tone, testID, icon }: PropsWithChildren<{ tone: 'warning' | 'danger' | 'info'; testID?: string; icon?: ReactNode }>) {
  const styles = useStyles()
  const { c } = useTheme()
  const palette =
    tone === 'danger' ? { bg: c.dangerBg, fg: c.danger } : tone === 'warning' ? { bg: c.cautionBg, fg: c.caution } : { bg: c.brandTint, fg: c.ink }
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]} testID={testID}>
      {icon}
      <Text style={[styles.bannerText, { color: palette.fg }]}>{children}</Text>
    </View>
  )
}

/** Pill for modes and small tags (radius 999). */
export function Pill({ label, testID }: { label: string; testID?: string }) {
  const styles = useStyles()
  return (
    <View style={styles.pill} testID={testID}>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  )
}

/** Thin divider in the hairline color. */
export function Hairline() {
  const styles = useStyles()
  return <View style={styles.hairline} />
}

const useStyles = makeStyles((c) => ({
  banner: { alignItems: 'flex-start', borderRadius: radius.chip, flexDirection: 'row', gap: space.sm, padding: space.md },
  bannerText: { ...type.label, flex: 1 },
  body: { ...type.body, color: c.ink },
  bodyStrong: { ...type.bodyStrong, color: c.ink },
  card: {
    backgroundColor: c.card,
    borderColor: c.hairline,
    borderRadius: radius.card,
    borderWidth: 1,
    gap: space.md,
    padding: space.lg,
  },
  hairline: { backgroundColor: c.hairline, height: 1 },
  label: { ...type.label, color: c.inkMuted },
  link: { ...type.bodyStrong, color: c.brand, paddingVertical: space.md },
  muted: { ...type.caption, color: c.inkMuted },
  pill: { alignSelf: 'flex-start', backgroundColor: c.brandTint, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  pillText: { ...type.label, color: c.ink },
  primary: {
    alignItems: 'center',
    backgroundColor: c.brand,
    borderRadius: radius.button,
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'center',
    minHeight: PRIMARY_HEIGHT,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
  },
  primaryText: { ...type.bodyStrong, color: c.onBrand, flexShrink: 1, textAlign: 'center' },
  secondary: {
    alignItems: 'center',
    borderColor: c.controlBorder,
    borderRadius: radius.button,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'center',
    minHeight: TOUCH,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  secondaryOnDeep: { borderColor: c.onDeepMuted },
  secondaryText: { ...type.bodyStrong, color: c.ink, flexShrink: 1, textAlign: 'center' },
  segment: {
    alignItems: 'center',
    borderRadius: radius.chip,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: TOUCH,
    minWidth: TOUCH,
    paddingHorizontal: space.md,
  },
  segmentCompact: { flexGrow: 0 },
  segmentDense: { paddingHorizontal: space.xs },
  segmentSelected: { backgroundColor: c.ink },
  segmentText: { ...type.bodyStrong, color: c.ink },
  segmentTextSelected: { color: c.paper },
  segmented: {
    backgroundColor: c.card,
    borderColor: c.hairline,
    borderRadius: radius.button,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.xs,
    padding: space.xs,
  },
  segmentedCompact: { alignSelf: 'flex-start', flexWrap: 'nowrap' },
  state: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  stateBody: { ...type.body, color: c.inkMuted, textAlign: 'center' },
  stateTitle: { ...type.title, color: c.ink, textAlign: 'center' },
  title: { ...type.title, color: c.ink },
}))

/** Screen content padding: 16 side margins, 24 between cards. */
export const screenContent: ViewStyle = { gap: layout.gap, paddingBottom: space.xxl, paddingHorizontal: layout.margin, paddingTop: layout.margin }
