import { describe, expect, it } from 'vitest'
import { apartPx, breatheOffsets, endOffsets, HALVES_MOTION, halvesHaptics, settleMs, startOffsets } from './halves-motion'

describe('halves motion', () => {
  it('keeps the waiting gap of the kit illustration (22 of 240 at mark scale 0.36)', () => {
    const markSize = 512 * 0.36
    expect(apartPx(markSize)).toBeCloseTo(22, 0)
  })

  it('joins at the seat, misses 8 px past it, and waits apart', () => {
    expect(endOffsets('join', 160)).toEqual({ left: 0, right: 0 })
    expect(endOffsets('short', 160)).toEqual({ left: 0, right: 0 })
    expect(endOffsets('miss', 160)).toEqual({ left: 0, right: -8 })
    const waiting = endOffsets('waiting', 160)
    expect(waiting.left).toBeLessThan(0)
    expect(waiting.right).toBe(-waiting.left)
  })

  it('slides in from both sides', () => {
    for (const state of ['join', 'miss', 'short'] as const) {
      const start = startOffsets(state, 160)
      expect(start.left).toBeLessThan(0)
      expect(start.right).toBeGreaterThan(0)
    }
  })

  it('breathes 6 px toward each other', () => {
    const rest = endOffsets('waiting', 200)
    const near = breatheOffsets(200)
    expect(near.left - rest.left).toBeCloseTo(HALVES_MOTION.breathePx)
    expect(rest.right - near.right).toBeCloseTo(HALVES_MOTION.breathePx)
  })

  it('maps each state to its haptic', () => {
    expect(halvesHaptics('join')).toEqual([{ delayMs: 0, style: 'light' }])
    expect(halvesHaptics('miss')).toEqual([{ delayMs: 0, style: 'heavy' }])
    expect(halvesHaptics('short').map((step) => step.style)).toEqual(['light', 'light'])
    expect(halvesHaptics('waiting')).toEqual([])
  })

  it('lets the text in after 240 ms, or at once with reduce motion', () => {
    expect(settleMs('join', false)).toBe(240)
    expect(settleMs('miss', true)).toBe(0)
    expect(settleMs('waiting', false)).toBe(0)
  })
})
