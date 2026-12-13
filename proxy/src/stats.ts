export interface Summary {
  count: number
  median: number
  p25: number
  p75: number
  min: number
  max: number
}

/**
 * Percentile with linear interpolation between closest ranks (the same definition as
 * numpy.percentile's default and Excel's PERCENTILE.INC). `sorted` must be ascending.
 */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) throw new Error('percentile of an empty list')
  if (p < 0 || p > 100) throw new Error('p must be between 0 and 100')
  const rank = (p / 100) * (sorted.length - 1)
  const low = Math.floor(rank)
  const high = Math.ceil(rank)
  const weight = rank - low
  return sorted[low]! + (sorted[high]! - sorted[low]!) * weight
}

export function summarize(values: readonly number[]): Summary | null {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b)
  if (sorted.length === 0) return null
  return {
    count: sorted.length,
    max: sorted[sorted.length - 1]!,
    median: percentile(sorted, 50),
    min: sorted[0]!,
    p25: percentile(sorted, 25),
    p75: percentile(sorted, 75),
  }
}
