import { describe, expect, it } from 'vitest'
import { compactUsd } from './witness-ui'

describe('compactUsd', () => {
  it('abbreviates billions and millions without a trailing .0', () => {
    expect(compactUsd(171_824_222_744, 'en')).toBe('$171.8B')
    expect(compactUsd(25_000_000_000, 'en')).toBe('$25B')
    expect(compactUsd(3_400_000, 'en')).toBe('$3.4M')
  })

  it('uses Spanish units', () => {
    expect(compactUsd(171_824_222_744, 'es')).toBe('US$ 171,8 mil M')
  })

  it('keeps small prices precise', () => {
    expect(compactUsd(0.9996, 'en')).toBe('$0.9996')
    expect(compactUsd(null, 'en')).toBe('—')
  })
})
