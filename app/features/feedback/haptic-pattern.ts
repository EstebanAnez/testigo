import type { StatusTone } from '@/constants/theme'

export interface HapticStep {
  /** Milliseconds after the previous step. */
  delayMs: number
  style: 'light' | 'heavy'
}

/** Verified: one light tap. Caution: two taps. Danger: one heavy buzz. */
export function hapticPattern(tone: StatusTone): HapticStep[] {
  if (tone === 'verified') return [{ delayMs: 0, style: 'light' }]
  if (tone === 'caution')
    return [
      { delayMs: 0, style: 'light' },
      { delayMs: 140, style: 'light' },
    ]
  return [{ delayMs: 0, style: 'heavy' }]
}
