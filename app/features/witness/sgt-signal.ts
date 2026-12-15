import type { SgtData } from '@/utils/proxy-client'

/** Shows the payer's Seeker Genesis Token status in Why?. Set to false to remove it everywhere. */
export const SGT_SIGNAL_ENABLED = true

/** Which line to show, or null to show nothing: no answer, or an answer about another wallet. */
export function sgtSignalKey(data: SgtData | undefined, payer: string | null): 'sgt.holds' | 'sgt.none' | null {
  if (!SGT_SIGNAL_ENABLED || !data || payer === null || data.address !== payer) return null
  if (typeof data.holdsSgt !== 'boolean') return null
  return data.holdsSgt ? 'sgt.holds' : 'sgt.none'
}
