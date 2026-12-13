import { describe, expect, it } from 'vitest'
import { normalizeAmount } from './amount'

describe('normalizeAmount', () => {
  it.each([
    ['10', '10'],
    [' 12.5 ', '12.5'],
    ['12,5', '12.5'],
    ['007', '7'],
    ['0.000001', '0.000001'],
  ])('accepts %s as %s', (input, output) => {
    expect(normalizeAmount(input)).toBe(output)
  })

  it.each(['', '0', '0.0', '-1', '1.0000001', 'abc', '1e3', '1.2.3', undefined])('rejects %s', (input) => {
    expect(normalizeAmount(input)).toBeNull()
  })
})
