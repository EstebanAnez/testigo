import { describe, expect, it } from 'vitest'
import { DEFAULT_PROXY_URL, resolveProxyUrl } from './proxy-url'

describe('resolveProxyUrl', () => {
  it('uses the Vercel URL when nothing overrides it', () => {
    expect(resolveProxyUrl(undefined, false)).toBe(DEFAULT_PROXY_URL)
    expect(resolveProxyUrl('  ', true)).toBe(DEFAULT_PROXY_URL)
  })

  it('lets development builds use the local proxy', () => {
    expect(resolveProxyUrl('http://10.0.2.2:8787/', true)).toBe('http://10.0.2.2:8787')
  })

  it('ignores a plain http override in release builds', () => {
    expect(resolveProxyUrl('http://10.0.2.2:8787', false)).toBe(DEFAULT_PROXY_URL)
  })

  it('accepts an https override in release builds', () => {
    expect(resolveProxyUrl('https://example.vercel.app/', false)).toBe('https://example.vercel.app')
  })
})
