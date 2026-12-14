import { describe, expect, it } from 'vitest'
import { hapticPattern } from './haptic-pattern'

describe('hapticPattern', () => {
  it('is a light tap for verified, two taps for caution and a heavy buzz for danger', () => {
    expect(hapticPattern('verified')).toEqual([{ delayMs: 0, style: 'light' }])
    expect(hapticPattern('caution').map((step) => step.style)).toEqual(['light', 'light'])
    expect(hapticPattern('caution')[1]!.delayMs).toBeGreaterThan(0)
    expect(hapticPattern('danger')).toEqual([{ delayMs: 0, style: 'heavy' }])
  })
})
