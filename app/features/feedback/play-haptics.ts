import * as Haptics from 'expo-haptics'
import type { HapticStep } from './haptic-pattern'

/** Plays a haptic pattern. Errors (no vibrator, haptics off) are ignored. */
export async function playHaptics(steps: HapticStep[]) {
  for (const step of steps) {
    if (step.delayMs) await new Promise((resolve) => setTimeout(resolve, step.delayMs))
    await Haptics.impactAsync(step.style === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {})
  }
}
