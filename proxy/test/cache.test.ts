import { describe, expect, it, vi } from 'vitest'
import { TtlCache } from '../src/cache.js'

describe('TtlCache', () => {
  it('serves cached values until the TTL passes', async () => {
    let now = 0
    const cache = new TtlCache(10, () => now)
    const load = vi.fn(async () => 'value')
    expect(await cache.getOrLoad('k', 60_000, load)).toMatchObject({ cached: false, value: 'value' })
    now = 59_999
    expect(await cache.getOrLoad('k', 60_000, load)).toMatchObject({ cached: true })
    now = 60_000
    expect(await cache.getOrLoad('k', 60_000, load)).toMatchObject({ cached: false })
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('shares one load between concurrent misses', async () => {
    const cache = new TtlCache()
    const load = vi.fn(() => new Promise<number>((resolve) => setTimeout(() => resolve(1), 5)))
    const [a, b] = await Promise.all([cache.getOrLoad('k', 1000, load), cache.getOrLoad('k', 1000, load)])
    expect(load).toHaveBeenCalledTimes(1)
    expect([a.value, b.value]).toEqual([1, 1])
  })

  it('does not cache failures', async () => {
    const cache = new TtlCache()
    await expect(cache.getOrLoad('k', 1000, () => Promise.reject(new Error('boom')))).rejects.toThrow('boom')
    expect(await cache.getOrLoad('k', 1000, async () => 2)).toMatchObject({ cached: false, value: 2 })
  })

  it('evicts the oldest entry when full', async () => {
    const cache = new TtlCache(2)
    await cache.getOrLoad('a', 1000, async () => 'a')
    await cache.getOrLoad('b', 1000, async () => 'b')
    await cache.getOrLoad('c', 1000, async () => 'c')
    const reload = vi.fn(async () => 'a2')
    await cache.getOrLoad('a', 1000, reload)
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
