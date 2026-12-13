export const COINGECKO_PRO_BASE_URL = 'https://pro-api.coingecko.com/api/v3'

/** A failure the API maps to a clean JSON error. `status` is what Testigo returns, not upstream's. */
export class ApiError extends Error {
  constructor(
    readonly status: 400 | 404 | 409 | 429 | 500 | 502 | 503 | 504,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export interface CoinGeckoClient {
  get<T>(path: string, params?: Record<string, string | number | boolean>): Promise<T>
}

export interface CoinGeckoClientOptions {
  apiKey: string | undefined
  baseUrl?: string
  fetch?: typeof fetch
  timeoutMs?: number
}

export function createCoinGeckoClient({
  apiKey,
  baseUrl = COINGECKO_PRO_BASE_URL,
  fetch: fetchImpl = fetch,
  timeoutMs = 10_000,
}: CoinGeckoClientOptions): CoinGeckoClient {
  return {
    async get<T>(path: string, params: Record<string, string | number | boolean> = {}) {
      if (!apiKey) {
        throw new ApiError(503, 'key_not_configured', 'The proxy has no CoinGecko API key configured')
      }
      const url = new URL(`${baseUrl}${path}`)
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value))

      let response: Response
      try {
        response = await fetchImpl(url, {
          headers: { accept: 'application/json', 'x-cg-pro-api-key': apiKey },
          signal: AbortSignal.timeout(timeoutMs),
        })
      } catch (error) {
        if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
          throw new ApiError(504, 'upstream_timeout', 'CoinGecko did not answer in time')
        }
        throw new ApiError(502, 'upstream_unreachable', 'Could not reach CoinGecko')
      }

      if (!response.ok) {
        // Drain the body so the connection is released; never echo upstream text, which may contain details we don't control.
        await response.body?.cancel().catch(() => undefined)
        throw mapUpstreamStatus(response.status)
      }
      try {
        return (await response.json()) as T
      } catch {
        throw new ApiError(502, 'upstream_bad_response', 'CoinGecko returned an unreadable response')
      }
    },
  }
}

export function mapUpstreamStatus(status: number): ApiError {
  if (status === 400 || status === 422) return new ApiError(400, 'upstream_rejected_request', 'CoinGecko rejected the request parameters')
  if (status === 401 || status === 403) return new ApiError(502, 'upstream_auth', 'The proxy could not authenticate with CoinGecko')
  if (status === 404) return new ApiError(404, 'not_found', 'CoinGecko has no data for this request')
  if (status === 429) return new ApiError(503, 'upstream_rate_limited', 'CoinGecko is rate limiting the proxy; try again shortly')
  return new ApiError(502, 'upstream_error', `CoinGecko returned an error (${status})`)
}
