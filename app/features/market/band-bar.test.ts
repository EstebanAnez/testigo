import { describe, expect, it } from 'vitest'
import { bandBarLayout } from './band-bar'

describe('bandBarLayout', () => {
  it('centers the band with padding when there is no offer', () => {
    const layout = bandBarLayout(100, 200, 150, null)
    expect(layout.bandStart).toBeCloseTo(0.115, 2)
    expect(layout.bandEnd).toBeCloseTo(0.885, 2)
    expect(layout.anchor).toBeCloseTo(0.5, 5)
    expect(layout.offer).toBeNull()
  })
  it('widens the scale so an offer below the band stays on the bar', () => {
    const layout = bandBarLayout(1593, 1806, 1634, 1420)
    expect(layout.offer).toBeGreaterThan(0)
    expect(layout.offer!).toBeLessThan(layout.bandStart)
    expect(layout.bandEnd).toBeLessThan(1)
  })
  it('keeps every position between 0 and 1', () => {
    const layout = bandBarLayout(10, 10, 10, 10)
    for (const value of [layout.bandStart, layout.bandEnd, layout.anchor!, layout.offer!]) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })
})
