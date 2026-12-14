import { describe, expect, it, vi } from 'vitest'
import { retryOnce, walletErrorCode, withWalletHandoff } from './index'

const closed = () => Object.assign(new Error('The wallet session ended'), { code: 'session-closed' })
const isClosed = (error: unknown) => walletErrorCode(error) === 'session-closed'

describe('retryOnce', () => {
  it('retries a retryable failure exactly once', async () => {
    const run = vi.fn().mockRejectedValueOnce(closed()).mockResolvedValueOnce('signed')
    await expect(retryOnce(run, isClosed)).resolves.toBe('signed')
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('gives up after the second failure', async () => {
    const run = vi.fn().mockRejectedValue(closed())
    await expect(retryOnce(run, isClosed)).rejects.toMatchObject({ code: 'session-closed' })
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('does not retry other errors, such as a declined request', async () => {
    const run = vi.fn().mockRejectedValue(Object.assign(new Error('declined'), { code: 'request-declined' }))
    await expect(retryOnce(run, isClosed)).rejects.toMatchObject({ code: 'request-declined' })
    expect(run).toHaveBeenCalledOnce()
  })
})

describe('withWalletHandoff', () => {
  it('returns the result and works without the native module (tests, web)', async () => {
    await expect(withWalletHandoff(() => Promise.resolve(42))).resolves.toBe(42)
  })
})
