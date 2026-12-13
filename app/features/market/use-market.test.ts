import { describe, expect, it } from 'vitest'
import { classifyError } from './use-market'
import { ProxyError } from '@/utils/proxy-client'

describe('classifyError', () => {
  it('reports proxy answers by their code', () => {
    expect(classifyError(new ProxyError(503, 'upstream_rate_limited', 'busy'))).toEqual({
      code: 'upstream_rate_limited',
      kind: 'error',
    })
    expect(classifyError(new ProxyError(404, 'not_found', 'none'))).toEqual({ kind: 'empty' })
  })

  it('does not call a 404 from something other than the proxy "no price"', () => {
    expect(classifyError(new ProxyError(404, 'http_error', 'HTTP 404'))).toEqual({ code: 'http_error', kind: 'error' })
  })

  it('treats any failure that never reached the proxy as offline', () => {
    expect(classifyError(new TypeError('Network request failed'))).toEqual({ kind: 'offline' })
    expect(classifyError(new Error('timeout'))).toEqual({ kind: 'offline' })
  })
})
