import { PropsWithChildren, ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { colors, font, radius, space, TOUCH } from '@/constants/theme'

export function Card({ children, style, testID }: PropsWithChildren<{ style?: ViewStyle; testID?: string }>) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  )
}

export function Label({ children }: PropsWithChildren) {
  return <Text style={styles.label}>{children}</Text>
}

export function Muted({ children, testID }: PropsWithChildren<{ testID?: string }>) {
  return (
    <Text style={styles.muted} testID={testID}>
      {children}
    </Text>
  )
}

export function PrimaryButton({
  label,
  onPress,
  testID,
  tone = 'primary',
  disabled = false,
  busy = false,
}: {
  label: string
  onPress: () => void
  testID?: string
  tone?: 'primary' | 'danger' | 'fair' | 'expensive'
  disabled?: boolean
  busy?: boolean
}) {
  const base = { danger: colors.danger, expensive: colors.expensive, fair: colors.fair, primary: colors.primary }[tone]
  const inactive = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: disabled ? colors.neutral : base, opacity: pressed ? 0.85 : disabled ? 0.55 : 1 },
      ]}
      testID={testID}
    >
      {busy ? <ActivityIndicator color={colors.onPrimary} /> : null}
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  )
}

export function SecondaryButton({
  label,
  onPress,
  testID,
  disabled = false,
  busy = false,
}: {
  label: string
  onPress: () => void
  testID?: string
  disabled?: boolean
  busy?: boolean
}) {
  const inactive = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && { backgroundColor: colors.neutralSoft }, inactive && { opacity: 0.55 }]}
      testID={testID}
    >
      {busy ? <ActivityIndicator color={colors.primary} /> : null}
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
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
}: {
  compact?: boolean
  options: readonly SegmentOption<T>[]
  value: T | null
  onChange: (value: T) => void
  accessibilityLabel: string
  testIDPrefix?: string
}) {
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radiogroup"
      style={[styles.segmented, compact && styles.segmentedCompact]}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.segment, compact && styles.segmentCompact, selected && styles.segmentSelected]}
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
}: {
  kind: 'loading' | 'error' | 'offline' | 'empty'
  title: string
  body?: string
  action?: ReactNode
}) {
  return (
    <Card style={styles.state} testID={`state-${kind}`}>
      {kind === 'loading' ? <ActivityIndicator color={colors.primary} size="large" /> : null}
      <Text style={styles.stateTitle}>{title}</Text>
      {body ? <Text style={styles.stateBody}>{body}</Text> : null}
      {action}
    </Card>
  )
}

export function Banner({ children, tone, testID }: PropsWithChildren<{ tone: 'warning' | 'danger' | 'info'; testID?: string }>) {
  const palette =
    tone === 'danger'
      ? { bg: colors.dangerSoft, fg: colors.danger }
      : tone === 'warning'
        ? { bg: colors.expensiveSoft, fg: colors.expensive }
        : { bg: colors.neutralSoft, fg: colors.neutral }
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.fg }]} testID={testID}>
      <Text style={[styles.bannerText, { color: palette.fg }]}>{children}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: { borderLeftWidth: 4, borderRadius: radius.sm, padding: space.md },
  bannerText: { ...font.small, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: space.sm,
    padding: space.lg,
  },
  label: { ...font.label, color: colors.textMuted },
  muted: { ...font.small, color: colors.textMuted },
  primary: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'center',
    paddingVertical: space.sm,
    minHeight: 56,
    paddingHorizontal: space.xl,
  },
  primaryText: { ...font.bodyStrong, color: colors.onPrimary, flexShrink: 1, fontSize: 18, textAlign: 'center' },
  secondary: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: space.sm,
    justifyContent: 'center',
    minHeight: TOUCH,
    paddingVertical: space.xs,
    paddingHorizontal: space.lg,
  },
  secondaryText: { ...font.bodyStrong, color: colors.text, flexShrink: 1, textAlign: 'center' },
  segment: {
    alignItems: 'center',
    borderRadius: radius.sm,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: TOUCH,
    minWidth: TOUCH,
    paddingHorizontal: space.md,
  },
  segmentCompact: { flexGrow: 0 },
  segmentSelected: { backgroundColor: colors.text },
  segmentText: { ...font.bodyStrong, color: colors.text },
  segmentTextSelected: { color: colors.surface },
  segmented: {
    backgroundColor: colors.neutralSoft,
    borderRadius: radius.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.xs,
    padding: space.xs,
  },
  segmentedCompact: { alignSelf: 'flex-start', flexWrap: 'nowrap' },
  state: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  stateBody: { ...font.body, color: colors.textMuted, textAlign: 'center' },
  stateTitle: { ...font.heading, color: colors.text, textAlign: 'center' },
})
