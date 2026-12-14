import { useEffect, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { useTheme } from '@/constants/theme'
import { breatheOffsets, endOffsets, HALVES_MOTION, halvesHaptics, MARK_VIEWBOX, settleMs, startOffsets, type HalvesState } from '@/features/brand/halves-motion'
import { playHaptics } from '@/features/feedback/play-haptics'

/** The two halves, from logo/testigo-mark-light.svg (512 viewBox, 14-unit seam). */
export const LEFT_HALF = 'M126 100 H249.0 V378 L190 436 V212 H126 A34 34 0 0 1 92 178 V134 A34 34 0 0 1 126 100Z'
export const RIGHT_HALF = 'M263.0 100 H386 A34 34 0 0 1 420 134 V178 A34 34 0 0 1 386 212 H322 V436 L263.0 378Z'
/** The right half with its stem stopped short (illustrations/short-amount.svg). */
export const RIGHT_HALF_SHORT = 'M263.0 100 H386 A34 34 0 0 1 420 134 V178 A34 34 0 0 1 386 212 H322 V326 L263.0 268Z'

export interface HalvesMarkProps {
  state: HalvesState
  /** Width and height of the mark box in px (minimum 20). */
  size: number
  /** Changing it replays the motion. Undefined shows the resting frame without motion or haptics. */
  playKey?: string | number
  /** Colors of the halves. Defaults to the themed mark (light: brand + ink; dark: cream + light blue). */
  colors?: { left: string; right: string }
  /** Plays the state's haptic when the halves settle. */
  haptics?: boolean
  /** Called when the halves settle, so verdict text can enter after them. */
  onSettled?: () => void
  /** Hidden until `playKey` is first set (for verdicts that wait before they play). */
  waitForPlay?: boolean
  testID?: string
}

/**
 * The animated mark: `<HalvesMark state="join|miss|short|waiting" />`. Each half is its own layer that
 * slides horizontally; motion and haptics follow the brand kit. Reduce motion: a 150 ms cross-fade of the
 * resting frame only (and no breathing); haptics stay.
 */
export function HalvesMark({ state, size, playKey, colors, haptics = true, onSettled, waitForPlay = false, testID }: HalvesMarkProps) {
  const { c } = useTheme()
  const reduceMotion = useReducedMotion()
  const fill = colors ?? { left: c.markLeft, right: c.markRight }
  const rest = endOffsets(state, size)
  const left = useSharedValue(rest.left)
  const right = useSharedValue(rest.right)
  const opacity = useSharedValue(waitForPlay && playKey === undefined ? 0 : 1)
  const settledRef = useRef(onSettled)
  useEffect(() => {
    settledRef.current = onSettled
  })

  useEffect(() => {
    const end = endOffsets(state, size)
    const animated = playKey !== undefined
    cancelAnimation(left)
    cancelAnimation(right)

    if (state === 'waiting') {
      left.value = end.left
      right.value = end.right
      opacity.value = 1
      if (!reduceMotion) {
        const near = breatheOffsets(size)
        const half = { duration: HALVES_MOTION.breatheMs / 2, easing: Easing.inOut(Easing.sin) }
        left.value = withRepeat(withTiming(near.left, half), -1, true)
        right.value = withRepeat(withTiming(near.right, half), -1, true)
      }
      return () => {
        cancelAnimation(left)
        cancelAnimation(right)
      }
    }

    if (!animated) {
      left.value = end.left
      right.value = end.right
      opacity.value = waitForPlay ? 0 : 1
      return
    }

    if (reduceMotion) {
      left.value = end.left
      right.value = end.right
      opacity.value = 0
      opacity.value = withTiming(1, { duration: HALVES_MOTION.reducedFadeMs })
    } else {
      const start = startOffsets(state, size)
      left.value = start.left
      right.value = start.right
      opacity.value = 0
      opacity.value = withTiming(1, { duration: HALVES_MOTION.joinMs / 2 })
      const spring = { dampingRatio: 0.8, duration: HALVES_MOTION.joinMs }
      left.value = withSpring(end.left, spring)
      // The miss lands past its seat; the short stops without the lock (no spring).
      right.value =
        state === 'short'
          ? withTiming(end.right, { duration: HALVES_MOTION.joinMs, easing: Easing.out(Easing.cubic) })
          : withSpring(end.right, state === 'miss' ? { dampingRatio: 0.5, duration: HALVES_MOTION.joinMs } : spring)
    }

    const timer = setTimeout(() => {
      if (haptics) void playHaptics(halvesHaptics(state))
      settledRef.current?.()
    }, settleMs(state, reduceMotion))
    return () => clearTimeout(timer)
    // left, right and opacity are stable shared values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, size, playKey, reduceMotion, haptics, waitForPlay])

  const leftStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: left.value }] }))
  const rightStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: right.value }] }))
  const box = { height: size, width: size }
  const viewBox = `0 0 ${MARK_VIEWBOX} ${MARK_VIEWBOX}`

  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={box} testID={testID}>
      <Animated.View style={[StyleSheet.absoluteFill, leftStyle]}>
        <Svg height={size} viewBox={viewBox} width={size}>
          <Path d={LEFT_HALF} fill={fill.left} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, rightStyle]}>
        <Svg height={size} viewBox={viewBox} width={size}>
          <Path d={state === 'short' ? RIGHT_HALF_SHORT : RIGHT_HALF} fill={fill.right} />
        </Svg>
      </Animated.View>
    </View>
  )
}
