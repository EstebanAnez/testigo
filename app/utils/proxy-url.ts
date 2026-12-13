// Production proxy on Vercel. Development builds override it with EXPO_PUBLIC_PROXY_URL
// (http://10.0.2.2:8787 reaches the proxy running on this PC from the Android emulator).
export const DEFAULT_PROXY_URL = 'https://testigo-proxy.vercel.app'

/** Release builds only accept an https override; a plain http (local) URL is for development builds. */
export function resolveProxyUrl(override: string | undefined, isDev: boolean): string {
  const candidate = override?.trim()
  const usable = candidate && (isDev || candidate.startsWith('https://')) ? candidate : DEFAULT_PROXY_URL
  return usable.replace(/\/+$/, '')
}
