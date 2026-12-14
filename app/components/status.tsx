import { ChevronDown, ChevronUp, CircleCheck, OctagonX, TriangleAlert } from 'lucide-react-native'
import { PropsWithChildren, ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native'
import { makeStyles, radius, space, statusColors, TOUCH, type, useTheme, type StatusTone } from '@/constants/theme'
import { HALVES_MOTION } from '@/features/brand/halves-motion'
import { hapticPattern } from '@/features/feedback/haptic-pattern'
import { playHaptics } from '@/features/feedback/play-haptics'
import { Illustration, type IllustrationName } from './illustrations'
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

/**
 * Entrance for a verdict. It runs when `feedbackKey` changes and stays put for `settleMs`, so a verdict
 * that flickers while the user types does not buzz each time. With art, the halves move first (and play
 * the haptic); the text fades and scales in 200 ms after they settle. Without art, the haptic plays here.
 * Reduce motion: a 150 ms cross-fade only; haptics stay.
 */
function useVerdictEntrance(tone: StatusTone, feedbackKey: string, settleMs: number, hasArt: boolean) {
  const [opacity] = useState(() => new Animated.Value(0))
  const [grow] = useState(() => new Animated.Value(0))
  const [scale] = useState(() => grow.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }))
  const [playKey, setPlayKey] = useState<string | undefined>(undefined)
  const played = useRef<string | null>(null)
  const reduceRef = useRef(false)
  const textShown = useRef<string | null>(null)

  const showText = useCallback(
    (key: string) => {
      if (textShown.current === key) return
      textShown.current = key
      if (reduceRef.current) {
        grow.setValue(1)
        Animated.timing(opacity, { duration: HALVES_MOTION.reducedFadeMs, toValue: 1, useNativeDriver: true }).start()
        return
      }
      Animated.parallel([
        Animated.timing(opacity, { duration: HALVES_MOTION.textMs, easing: Easing.out(Easing.cubic), toValue: 1, useNativeDriver: true }),
        Animated.timing(grow, { duration: HALVES_MOTION.textMs, easing: Easing.out(Easing.cubic), toValue: 1, useNativeDriver: true }),
      ]).start()
    },
    [grow, opacity],
  )

  useEffect(() => {
    if (played.current === feedbackKey) return
    let cancelled = false
    let fallback: ReturnType<typeof setTimeout> | undefined
    const timer = setTimeout(async () => {
      played.current = feedbackKey
      reduceRef.current = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false)
      if (cancelled) return
      opacity.setValue(0)
      grow.setValue(0)
      if (hasArt) {
        setPlayKey(feedbackKey)
        // If the halves never report settling (unmounted, dropped frame), show the text anyway.
        fallback = setTimeout(() => showText(feedbackKey), HALVES_MOTION.joinMs + 400)
      } else {
        showText(feedbackKey)
        void playHaptics(hapticPattern(tone))
      }
    }, settleMs)
    return () => {
      cancelled = true
      clearTimeout(timer)
      if (fallback) clearTimeout(fallback)
    }
  }, [feedbackKey, tone, settleMs, hasArt, opacity, grow, showText])

  return {
    onArtSettled: () => {
      if (playKey) showText(playKey)
    },
    playKey,
    style: { opacity, transform: [{ scale }] },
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
  art,
  artSize = 160,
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
  /** Spot illustration above the block; its halves move before the text enters. */
  art?: IllustrationName
  /** 160 on full screens, 96 inline. */
  artSize?: number
}) {
  const styles = useStyles()
  const { c } = useTheme()
  const { t } = usePreferences()
  const colors = statusColors(c, tone)
  const [open, setOpen] = useState(defaultOpen)
  const entrance = useVerdictEntrance(tone, feedbackKey ?? `${tone}:${word}`, settleMs, Boolean(art))

  return (
    <View style={styles.wrap}>
      {art ? <Illustration motion={{ onSettled: entrance.onArtSettled, playKey: entrance.playKey, waitForPlay: true }} name={art} size={artSize} /> : null}
      <Animated.View
        accessibilityLiveRegion="polite"
        accessible={false}
        style={[styles.block, { backgroundColor: colors.fill }, entrance.style]}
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
