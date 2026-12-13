interface Entry<T> {
  value: T
  storedAt: number
  expiresAt: number
}

/**
 * Small in-memory TTL cache. On Vercel each function instance has its own copy, which is fine:
 * the CDN (Cache-Control s-maxage) absorbs most traffic and this only smooths bursts per instance.
 * Concurrent misses for the same key share one upstream request.
 */
export class TtlCache {
  private readonly entries = new Map<string, Entry<unknown>>()
  private readonly inflight = new Map<string, Promise<unknown>>()

  constructor(
    private readonly maxEntries = 500,
    private readonly now: () => number = Date.now,
  ) {}

  async getOrLoad<T>(
    key: string,
    ttlMs: number,
    load: () => Promise<T>,
  ): Promise<{ value: T; cached: boolean; storedAt: number }> {
    const entry = this.entries.get(key) as Entry<T> | undefined
    if (entry && entry.expiresAt > this.now()) {
      return { cached: true, storedAt: entry.storedAt, value: entry.value }
    }
    const pending = this.inflight.get(key) as Promise<T> | undefined
    if (pending) {
      const value = await pending
      return { cached: true, storedAt: this.entries.get(key)?.storedAt ?? this.now(), value }
    }
    const promise = load()
    this.inflight.set(key, promise)
    try {
      const value = await promise
      const storedAt = this.now()
      this.set(key, { expiresAt: storedAt + ttlMs, storedAt, value })
      return { cached: false, storedAt, value }
    } finally {
      this.inflight.delete(key)
    }
  }

  private set(key: string, entry: Entry<unknown>) {
    if (this.entries.size >= this.maxEntries && !this.entries.has(key)) {
      // Evict the oldest insertion; Map preserves insertion order.
      const oldest = this.entries.keys().next().value
      if (oldest !== undefined) this.entries.delete(oldest)
    }
    this.entries.set(key, entry)
  }

  clear() {
    this.entries.clear()
  }
}
