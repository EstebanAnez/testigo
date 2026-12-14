import * as SplashScreen from 'expo-splash-screen'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { useTheme } from '@/constants/theme'
import { HALVES_MOTION } from '@/features/brand/halves-motion'
import { HalvesMark } from './halves-mark'

// Keep the native splash up until the handoff overlay has drawn its first frame.
void SplashScreen.preventAutoHideAsync().catch(() => undefined)
SplashScreen.setOptions({ duration: HALVES_MOTION.reducedFadeMs, fade: true })

/** Native splash image width in dp (app.json, expo-splash-screen imageWidth) and the mark's scale inside it. */
const SPLASH_IMAGE_DP = 200
const SPLASH_MARK_SCALE = 0.62
const HOLD_MS = 250
const FADE_MS = 200

/**
 * The splash handoff: a copy of the native splash (brand blue, cream and ink halves) that plays the
 * join, holds a moment and fades into the app. Reduce motion: cross-fades only.
 */
export function SplashHandoff() {
  const { c } = useTheme()
  const reduceMotion = useReducedMotion()
  const [playKey, setPlayKey] = useState<number | undefined>(undefined)
  const [done, setDone] = useState(false)
  const opacity = useSharedValue(1)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }))
  if (done) return null

  function start() {
    if (playKey !== undefined) return
    SplashScreen.hide()
    setPlayKey(1)
    // If anything stalls, never leave the overlay over the app.
    timers.current.push(setTimeout(() => setDone(true), 3000))
  }

  function finish() {
    const fade = reduceMotion ? HALVES_MOTION.reducedFadeMs : FADE_MS
    timers.current.push(
      setTimeout(
        () => {
          opacity.value = withTiming(0, { duration: fade })
          timers.current.push(setTimeout(() => setDone(true), fade))
        },
        reduceMotion ? 0 : HOLD_MS,
      ),
    )
  }

  return (
    <Animated.View
      onLayout={start}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: c.brandSolid }, style]}
      testID="splash-handoff"
    >
      <HalvesMark
        colors={{ left: c.markOnBrandLeft, right: c.markOnBrandRight }}
        onSettled={finish}
        playKey={playKey}
        size={SPLASH_IMAGE_DP * SPLASH_MARK_SCALE}
        state="join"
        waitForPlay
      />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  overlay: { alignItems: 'center', justifyContent: 'center' },
})
