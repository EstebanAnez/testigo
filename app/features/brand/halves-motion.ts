import type { StatusTone } from '@/constants/theme'
import { hapticPattern, type HapticStep } from '@/features/feedback/haptic-pattern'

/**
 * "The two halves" motion, from the brand kit (v1.1). Pure numbers, so the component stays thin.
 *
 * - join: halves slide in from left and right and lock into the T, 240 ms soft spring; light haptic.
 * - miss: the right half overshoots 8 px and stays offset; heavy haptic.
 * - short: the right half (short stem) slides in and stops without the lock; two light haptics.
 * - waiting: halves breathe 6 px toward each other, 1.2 s loop. The only loop in the app.
 *
 * Verdict text fades and scales in 200 ms after the halves settle. With reduce motion on: a 150 ms
 * cross-fade only; haptics stay.
 */
export type HalvesState = 'join' | 'miss' | 'short' | 'waiting'

export const HALVES_MOTION = {
  /** How far each half sits from its seat while waiting, in mark units (512 viewBox). */
  apartUnits: 61,
  breathePx: 6,
  breatheMs: 1200,
  joinMs: 240,
  missOvershootPx: 8,
  reducedFadeMs: 150,
  textMs: 200,
} as const

/** Mark viewBox size: the paths come from logo/testigo-mark-light.svg. */
export const MARK_VIEWBOX = 512

export interface HalvesOffsets {
  left: number
  right: number
}

/** Pixels each half sits from its seat while apart, for a mark drawn `size` px wide. */
export function apartPx(size: number): number {
  return (HALVES_MOTION.apartUnits * size) / MARK_VIEWBOX
}

/** Where the halves start (horizontal offset in px, negative is left). */
export function startOffsets(state: HalvesState, size: number): HalvesOffsets {
  const apart = apartPx(size)
  if (state === 'waiting') return { left: -apart, right: apart }
  return { left: -apart * 1.5, right: apart * 1.5 }
}

/** Where the halves come to rest. The miss overshoots past its seat, into the other half. */
export function endOffsets(state: HalvesState, size: number): HalvesOffsets {
  if (state === 'waiting') return startOffsets('waiting', size)
  if (state === 'miss') return { left: 0, right: -HALVES_MOTION.missOvershootPx }
  return { left: 0, right: 0 }
}

/** The breathing range while waiting: each half moves this far toward the other and back. */
export function breatheOffsets(size: number): HalvesOffsets {
  const apart = apartPx(size)
  return { left: -apart + HALVES_MOTION.breathePx, right: apart - HALVES_MOTION.breathePx }
}

const STATE_TONE: Record<Exclude<HalvesState, 'waiting'>, StatusTone> = { join: 'verified', miss: 'danger', short: 'caution' }

/** Join: one light tap. Short: two light taps. Miss: one heavy buzz. Waiting: none. */
export function halvesHaptics(state: HalvesState): HapticStep[] {
  return state === 'waiting' ? [] : hapticPattern(STATE_TONE[state])
}

/** Time from the start of the motion until the halves settle and the verdict text may enter. */
export function settleMs(state: HalvesState, reduceMotion: boolean): number {
  if (state === 'waiting' || reduceMotion) return 0
  return HALVES_MOTION.joinMs
}
