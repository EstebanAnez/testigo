/** Fixed-window counters in memory. Good enough for a demo on one serverless instance; resets on cold start. */
export class RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>()

  constructor(private readonly now: () => number = Date.now) {}

  /** Counts one hit for `key`. Returns false when the key is over `limit` in the current window. */
  hit(key: string, limit: number, windowMs: number): boolean {
    const now = this.now()
    const current = this.windows.get(key)
    if (!current || current.resetAt <= now) {
      this.windows.set(key, { count: 1, resetAt: now + windowMs })
      return true
    }
    if (current.count >= limit) return false
    current.count += 1
    return true
  }
}
