import { describe, expect, it } from 'vitest'
import type { SgtData } from '@/utils/proxy-client'
import { sgtSignalKey } from './sgt-signal'

const data = (holdsSgt: boolean): SgtData => ({ address: 'payer', cluster: 'mainnet', holdsSgt })

describe('sgtSignalKey', () => {
  it('tells holders from non-holders', () => {
    expect(sgtSignalKey(data(true), 'payer')).toBe('sgt.holds')
    expect(sgtSignalKey(data(false), 'payer')).toBe('sgt.none')
  })

  it('shows nothing without a trustworthy answer', () => {
    expect(sgtSignalKey(undefined, 'payer')).toBeNull()
    expect(sgtSignalKey(data(true), null)).toBeNull()
    expect(sgtSignalKey(data(true), 'someone-else')).toBeNull()
    expect(sgtSignalKey({ address: 'payer', cluster: 'mainnet' } as SgtData, 'payer')).toBeNull()
  })
})
