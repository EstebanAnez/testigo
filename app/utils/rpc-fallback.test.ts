import { describe, expect, it, vi } from 'vitest'
import type { RpcTransport } from '@solana/kit'
import { createFallbackTransport } from './rpc-fallback'

const payload = { id: '1', jsonrpc: '2.0', method: 'getHealth', params: [] }

function transports(behaviour: Record<string, () => Promise<unknown>>) {
  const calls: string[] = []
  const create = (url: string) =>
    (async () => {
      calls.push(url)
      return behaviour[url]!()
    }) as unknown as RpcTransport
  return { calls, create }
}

describe('createFallbackTransport', () => {
  it('uses only the first endpoint while it answers', async () => {
    const { calls, create } = transports({ a: async () => ({ result: 'ok' }), b: async () => ({ result: 'b' }) })
    const transport = createFallbackTransport(['a', 'b'], create)
    await expect(transport({ payload })).resolves.toEqual({ result: 'ok' })
    expect(calls).toEqual(['a'])
  })

  it('moves to the next endpoint when the first fails at the HTTP level', async () => {
    const { calls, create } = transports({
      a: async () => Promise.reject(new Error('HTTP 429')),
      b: async () => ({ result: 'b' }),
    })
    const transport = createFallbackTransport(['a', 'b'], create)
    await expect(transport({ payload })).resolves.toEqual({ result: 'b' })
    expect(calls).toEqual(['a', 'b'])
  })

  it('passes a JSON-RPC error response through without trying the next endpoint', async () => {
    const rpcError = { error: { code: -32002, message: 'Transaction simulation failed' } }
    const { calls, create } = transports({ a: async () => rpcError, b: async () => ({ result: 'b' }) })
    const transport = createFallbackTransport(['a', 'b'], create)
    await expect(transport({ payload })).resolves.toEqual(rpcError)
    expect(calls).toEqual(['a'])
  })

  it('throws the last error when every endpoint fails, and does not retry an aborted request', async () => {
    const { create } = transports({
      a: async () => Promise.reject(new Error('a down')),
      b: async () => Promise.reject(new Error('b down')),
    })
    await expect(createFallbackTransport(['a', 'b'], create)({ payload })).rejects.toThrow('b down')
    const controller = new AbortController()
    controller.abort()
    const second = vi.fn(async () => ({ result: 'b' }))
    const abortAware = createFallbackTransport(
      ['a', 'b'],
      (url) => (url === 'a' ? async () => Promise.reject(new Error('aborted')) : second) as unknown as RpcTransport,
    )
    await expect(abortAware({ payload, signal: controller.signal })).rejects.toThrow('aborted')
    expect(second).not.toHaveBeenCalled()
  })

  it('drops blank and repeated URLs, and needs at least one', () => {
    const { create } = transports({})
    const spy = vi.fn(create)
    createFallbackTransport(['a', ' a ', '', 'b'], spy)
    expect(spy.mock.calls.map(([url]) => url)).toEqual(['a', 'b'])
    expect(() => createFallbackTransport(['  '], create)).toThrow()
  })
})
