/** Horizontal positions (0 to 1) for the fair band bar: the band, the CoinGecko price and the offer. */
export interface BandBarLayout {
  bandStart: number
  bandEnd: number
  anchor: number | null
  offer: number | null
}

/**
 * The scale spans the band plus padding, widened to include the offer, so an offer far outside the
 * band still shows at the edge of the bar instead of off screen.
 */
export function bandBarLayout(low: number, high: number, anchor: number | null, offer: number | null): BandBarLayout {
  const values = [low, high, ...(offer !== null && Number.isFinite(offer) ? [offer] : [])]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = (max - min) * 0.15 || max * 0.02 || 1
  const start = min - pad
  const span = max + pad - start
  const at = (value: number) => Math.min(1, Math.max(0, (value - start) / span))
  return {
    anchor: anchor !== null && Number.isFinite(anchor) ? at(anchor) : null,
    bandEnd: at(high),
    bandStart: at(low),
    offer: offer !== null && Number.isFinite(offer) ? at(offer) : null,
  }
}
