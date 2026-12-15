import { StatusLine } from '@/components/status'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatDollarPrice } from '@/utils/format'
import { pegStatus } from './peg'

/** "USDT is trading at $0.97 worldwide right now." Shows nothing while the coin holds its $1 peg. */
export function PegWarning({ asset, priceUsd }: { asset: string; priceUsd: number | null }) {
  const { locale, t } = usePreferences()
  if (priceUsd === null || pegStatus(priceUsd) !== 'off') return null
  return (
    <StatusLine testID="peg-warning" tone="caution">
      {t('peg.off', { asset, price: formatDollarPrice(priceUsd, locale) })}
    </StatusLine>
  )
}
