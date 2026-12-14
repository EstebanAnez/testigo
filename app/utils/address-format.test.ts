import { describe, expect, it } from 'vitest'
import { addressGroups, differingGroups } from './address-format'

describe('addressGroups', () => {
  it('splits into groups of 4 with a shorter last group', () => {
    expect(addressGroups('Es9vMFrzaCER')).toEqual(['Es9v', 'MFrz', 'aCER'])
    expect(addressGroups('ABCDEF')).toEqual(['ABCD', 'EF'])
  })
})

describe('differingGroups', () => {
  it('flags only the groups that change', () => {
    expect(differingGroups('AAAABBBBCCCC', 'AAAAXXXXCCCC')).toEqual([false, true, false])
  })
  it('flags extra groups when the actual address is longer', () => {
    expect(differingGroups('AAAA', 'AAAABBBB')).toEqual([false, true])
  })
})
