/** Judge mode pays at most this many test tokens (the proxy's cap). */
export const JUDGE_MAX_TOKENS = 50

/** A plain decimal above 0 with at most 6 decimals (comma accepted), or null. */
export function normalizeAmount(text: string | undefined): string | null {
  const value = (text ?? '').trim().replace(',', '.')
  if (!/^\d{1,9}(\.\d{1,6})?$/.test(value) || Number(value) <= 0) return null
  return value.replace(/^0+(?=\d)/, '')
}
