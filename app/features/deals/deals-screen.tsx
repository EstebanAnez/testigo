import { useRouter } from 'expo-router'
import { Alert, ScrollView, Text } from 'react-native'
import { StatusLine } from '@/components/status'
import { Card, Label, Muted, PrimaryButton, screenContent, SecondaryButton, StateView } from '@/components/ui'
import { makeStyles, type, type StatusTone } from '@/constants/theme'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { ExternalLink, Mono } from '@/features/witness/witness-ui'
import { explorerTxUrl } from '@/utils/devnet'
import { formatDateTime, formatDecimalString } from '@/utils/format'
import type { DealEntry } from './deals-core'
import { clearDeals, useDeals } from './deals-store'

const TONE: Record<DealEntry['verdict'], StatusTone> = { fake: 'danger', real: 'verified', short: 'caution' }
const WORD = { fake: 'witness.fakeTitle', real: 'witness.realTitle', short: 'witness.shortTitle' } as const

/** Past Witness results, kept only on this phone. */
export function DealsScreen() {
  const styles = useStyles()
  const router = useRouter()
  const { t } = usePreferences()
  const deals = useDeals()

  const confirmClear = () =>
    Alert.alert(t('deals.clearTitle'), t('deals.clearBody'), [
      { style: 'cancel', text: t('deals.cancel') },
      { onPress: () => void clearDeals(), style: 'destructive', text: t('deals.clear') },
    ])

  return (
    <ScrollView contentContainerStyle={screenContent} style={styles.screen} testID="deals-screen">
      {deals === null ? null : deals.length === 0 ? (
        <StateView
          action={<PrimaryButton label={t('witness.tabTitle')} onPress={() => router.back()} testID="deals-start" />}
          body={t('deals.emptyBody')}
          illustration="no-deals"
          kind="empty"
          title={t('deals.emptyTitle')}
        />
      ) : (
        <>
          <Muted>{t('deals.intro')}</Muted>
          {deals.map((deal) => (
            <DealCard deal={deal} key={deal.signature} />
          ))}
          <SecondaryButton label={t('deals.clear')} onPress={confirmClear} testID="deals-clear" />
        </>
      )}
    </ScrollView>
  )
}

function DealCard({ deal }: { deal: DealEntry }) {
  const styles = useStyles()
  const { t, locale } = usePreferences()
  const received = formatDecimalString(deal.received, locale)
  const expected = deal.expected ? formatDecimalString(deal.expected, locale) : null
  return (
    <Card testID={`deal-${deal.verdict}`}>
      <StatusLine tone={TONE[deal.verdict]}>{t(WORD[deal.verdict])}</StatusLine>
      <Text style={styles.amount}>
        {deal.verdict === 'fake'
          ? t('deals.fakeAmount', { amount: received, symbol: deal.symbol })
          : deal.verdict === 'short' && expected
            ? t('deals.shortAmount', { expected, received, symbol: deal.symbol })
            : `${received} ${deal.symbol}`}
      </Text>
      <Muted style={type.numeric}>{formatDateTime(Date.parse(deal.at), locale)}</Muted>
      <ExternalLink label={t('receipt.payment')} url={explorerTxUrl(deal.signature)} />
      {deal.receipt ? (
        <>
          <Label>{t('deals.receiptHash')}</Label>
          <Mono testID="deal-receipt-hash">{deal.receipt.hash}</Mono>
          <ExternalLink label={t('receipt.memoLink')} testID="deal-memo-link" url={explorerTxUrl(deal.receipt.memoSignature)} />
        </>
      ) : null}
    </Card>
  )
}

const useStyles = makeStyles((c) => ({
  amount: { ...type.title, ...type.numeric, color: c.ink },
  screen: { backgroundColor: c.paper, flex: 1 },
}))
