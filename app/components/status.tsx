import * as Haptics from 'expo-haptics'
import { ChevronDown, ChevronUp, CircleCheck, OctagonX, TriangleAlert } from 'lucide-react-native'
import { PropsWithChildren, ReactNode, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native'
import { makeStyles, radius, space, statusColors, TOUCH, type, useTheme, type StatusTone } from '@/constants/theme'
import { hapticPattern } from '@/features/feedback/haptic-pattern'
import { usePreferences } from '@/features/preferences/preferences-provider'

/**
 * The three status shapes, reserved for statuses: circle-check (verified), triangle-alert (caution),
 * octagon-x (danger). Rounded, 2 px stroke.
 */
export function StatusIcon({ tone, size = 24, color }: { tone: StatusTone; size?: number; color: string }) {
  const props = { absoluteStrokeWidth: true, color, size, strokeWidth: 2 }
  if (tone === 'verified') return <CircleCheck {...props} />
  if (tone === 'caution') return <TriangleAlert {...props} />
  return <OctagonX {...props} />
}

async function playHaptics(tone: StatusTone) {
  for (const step of hapticPattern(tone)) {
    if (step.delayMs) await new Promise((resolve) => setTimeout(resolve, step.delayMs))
    await Haptics.impactAsync(step.style === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {})
  }
}

/**
 * Entrance (200 ms scale and fade) and haptics for a verdict. They run when `feedbackKey` changes and
 * stays put for `settleMs`, so a verdict that flickers while the user types does not buzz each time.
 * Reduce motion skips the animation; haptics still play.
 */
function useVerdictEntrance(tone: StatusTone, feedbackKey: string, settleMs: number) {
  const [progress] = useState(() => new Animated.Value(1))
  const [scale] = useState(() => progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }))
  const played = useRef<string | null>(null)
  useEffect(() => {
    if (played.current === feedbackKey) return
    let cancelled = false
    const timer = setTimeout(async () => {
      played.current = feedbackKey
      const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)
      if (cancelled) return
      if (!reduceMotion) {
        progress.setValue(0)
        Animated.timing(progress, { duration: 200, easing: Easing.out(Easing.cubic), toValue: 1, useNativeDriver: true }).start()
      }
      void playHaptics(tone)
    }, settleMs)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [feedbackKey, tone, settleMs, progress])
  return {
    opacity: progress,
    transform: [{ scale }],
  }
}

/**
 * Verdict first: full width, radius 24, padding 32, status fill, 40 px icon and the verdict word, one
 * plain sentence, then a "Why?" row that expands the details below the block.
 */
export function VerdictBlock({
  tone,
  word,
  sentence,
  why,
  testID,
  feedbackKey,
  settleMs = 0,
  defaultOpen = false,
}: {
  tone: StatusTone
  word: string
  sentence: string
  why?: ReactNode
  testID?: string
  /** Changes when a new verdict should animate and buzz. Defaults to tone + word. */
  feedbackKey?: string
  settleMs?: number
  defaultOpen?: boolean
}) {
  const styles = useStyles()
  const { c } = useTheme()
  const { t } = usePreferences()
  const colors = statusColors(c, tone)
  const [open, setOpen] = useState(defaultOpen)
  const entrance = useVerdictEntrance(tone, feedbackKey ?? `${tone}:${word}`, settleMs)

  return (
    <View style={styles.wrap}>
      <Animated.View
        accessibilityLiveRegion="polite"
        accessible={false}
        style={[styles.block, { backgroundColor: colors.fill }, entrance]}
        testID={testID}
      >
        <View accessibilityRole="header" accessible style={styles.head}>
          <StatusIcon color={colors.onFill} size={40} tone={tone} />
          <Text style={[styles.word, { color: colors.onFill }]}>{word}</Text>
        </View>
        <Text style={[styles.sentence, { color: colors.onFill }]}>{sentence}</Text>
        {why ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((value) => !value)}
            style={[styles.whyRow, { borderTopColor: colors.onFill }]}
            testID={testID ? `${testID}-why` : undefined}
          >
            <Text style={[styles.whyText, { color: colors.onFill }]}>{t('verdict.why')}</Text>
            {open ? <ChevronUp color={colors.onFill} size={24} strokeWidth={2} /> : <ChevronDown color={colors.onFill} size={24} strokeWidth={2} />}
          </Pressable>
        ) : null}
      </Animated.View>
      {why && open ? <View style={styles.details}>{why}</View> : null}
    </View>
  )
}

/** A small status row (color + shape + word), for lists and banners. */
export function StatusLine({ tone, children, testID }: PropsWithChildren<{ tone: StatusTone; testID?: string }>) {
  const styles = useStyles()
  const { c } = useTheme()
  const colors = statusColors(c, tone)
  return (
    <View style={[styles.statusLine, { backgroundColor: colors.bg }]} testID={testID}>
      <StatusIcon color={colors.text} size={20} tone={tone} />
      <Text style={[styles.statusLineText, { color: colors.text }]}>{children}</Text>
    </View>
  )
}

const useStyles = makeStyles(() => ({
  block: { borderRadius: radius.verdict, gap: space.lg, padding: space.xxl },
  details: { gap: space.md },
  head: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  sentence: { ...type.body },
  statusLine: { alignItems: 'center', borderRadius: radius.chip, flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  statusLineText: { ...type.label, flex: 1 },
  whyRow: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: -space.md,
    minHeight: TOUCH,
    opacity: 0.95,
  },
  whyText: { ...type.bodyStrong },
  word: { ...type.verdict, flexShrink: 1 },
  wrap: { gap: space.md },
}))
