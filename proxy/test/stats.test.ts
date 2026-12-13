import { describe, expect, it } from 'vitest'
import { percentile, summarize } from '../src/stats.js'

describe('percentile', () => {
  it('returns the middle value for an odd count', () => {
    expect(percentile([1, 2, 3], 50)).toBe(2)
  })

  it('interpolates between the two middle values for an even count', () => {
    expect(percentile([1, 2, 3, 4], 50)).toBe(2.5)
  })

  it('matches numpy/Excel inclusive quartiles', () => {
    // numpy.percentile([1530, 1540, 1545, 1560, 1600], [25, 75]) -> [1540, 1560]
    const sorted = [1530, 1540, 1545, 1560, 1600]
    expect(percentile(sorted, 25)).toBe(1540)
    expect(percentile(sorted, 75)).toBe(1560)
    // numpy.percentile([10, 20, 30, 40], 25) -> 17.5
    expect(percentile([10, 20, 30, 40], 25)).toBe(17.5)
  })

  it('handles a single value', () => {
    expect(percentile([7], 25)).toBe(7)
    expect(percentile([7], 75)).toBe(7)
  })

  it('rejects empty input and bad p', () => {
    expect(() => percentile([], 50)).toThrow()
    expect(() => percentile([1], 101)).toThrow()
  })
})

describe('summarize', () => {
  it('sorts before computing and reports every statistic', () => {
    expect(summarize([1600, 1530, 1560, 1540, 1545])).toEqual({
      count: 5,
      max: 1600,
      median: 1545,
      min: 1530,
      p25: 1540,
      p75: 1560,
    })
  })

  it('ignores non-finite values', () => {
    expect(summarize([Number.NaN, 5, Number.POSITIVE_INFINITY])?.count).toBe(1)
  })

  it('returns null when nothing is left', () => {
    expect(summarize([])).toBeNull()
  })
})
