import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { LineChart } from '@/components/line-chart'
import { StatusLine } from '@/components/status'
import { Card, Label, Muted, PrimaryButton, screenContent, Segmented, SecondaryButton, StateView } from '@/components/ui'
import { makeStyles, space, type } from '@/constants/theme'
import { isGlobalPriceOnly, MARKET_FIATS } from '@/features/market/currencies'
import { downsample, type CoinMarket } from '@/features/market/market-summary'
import { PegWarning } from '@/features/market/peg-warning'
import { RateCard } from '@/features/market/rate-card'
import { useHistory, useMarket, type MarketState } from '@/features/market/use-market'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatRateNumber, secondsSince } from '@/utils/format'

type Asset = 'USDT' | 'USDC'

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

export function TodayScreen() {
  const styles = useStyles()
  const router = useRouter()
  const { fiat, setFiat, locale, setLocale, t } = usePreferences()
  const [asset, setAsset] = useState<Asset>('USDT')
  const market = useMarket(fiat)
  const coin = asset === 'USDT' ? market.usdt : market.usdc

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={screenContent}
        refreshControl={<RefreshControl onRefresh={market.refetch} refreshing={false} />}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityHint="Long press for developer checks"
            delayLongPress={3000}
            onLongPress={__DEV__ ? () => router.push('/dev') : undefined}
            testID="home-title"
          >
            <Text style={styles.brand}>Testigo</Text>
          </Pressable>
          <Segmented
            accessibilityLabel={t('today.language')}
            compact
            onChange={setLocale}
            options={[
              { label: 'ES', value: 'es' },
              { label: 'EN', value: 'en' },
            ]}
            testIDPrefix="lang"
            value={locale}
          />
        </View>

        <View style={styles.stack}>
          <Label>{t('today.currency')}</Label>
          <Segmented
            accessibilityLabel={t('today.currency')}
            dense
            onChange={setFiat}
            options={MARKET_FIATS.map((value) => ({ label: value, value }))}
            testIDPrefix="fiat"
            value={fiat}
          />
          <Segmented
            accessibilityLabel={t('check.asset')}
            onChange={setAsset}
            options={[
              { label: 'USDT', value: 'USDT' },
              { label: 'USDC', value: 'USDC' },
            ]}
            testIDPrefix="asset"
            value={asset}
          />
        </View>

        <MarketBody asset={asset} coin={coin} market={market} />

        <PrimaryButton label={t('today.checkCta')} onPress={() => router.push('/check')} testID="today-check-cta" />
      </ScrollView>
    </SafeAreaView>
  )
}

function MarketBody({ asset, coin, market }: { asset: Asset; coin: CoinMarket; market: MarketState }) {
  const { fiat, t } = usePreferences()
  const retry = <SecondaryButton label={t('state.retry')} onPress={market.refetch} testID="retry" />

  // One coin can arrive before the other: keep loading instead of flashing "no price".
  if (market.loading || market.pending[asset === 'USDT' ? 'usdt' : 'usdc']) return <StateView illustration="fair-price" kind="loading" title={t('state.loading')} />
  if (!market.hasData && market.problem) {
    if (market.problem.kind === 'offline') {
      return <StateView action={retry} illustration="offline" kind="offline" title={t('state.offlineTitle')} />
    }
    if (market.problem.kind === 'empty') {
      return <StateView action={retry} illustration="fair-price" kind="empty" title={t('state.emptyTitle', { fiat })} />
    }
    return <StateView action={retry} body={t('state.errorBody', { code: market.problem.code })} kind="error" title={t('state.errorTitle')} />
  }
  if (!coin.band) {
    return <StateView action={retry} illustration="fair-price" kind="empty" title={t('state.emptyTitle', { fiat: `${asset}/${fiat}` })} />
  }

  return (
    <>
      {market.problem ? (
        <StatusLine testID="stale" tone="caution">
          {t('state.staleTitle')}. {t('state.stale')}
        </StatusLine>
      ) : null}
      <PegWarning asset={asset} priceUsd={coin.priceUsd} />
      <RateCard asset={asset} coin={coin} fiat={fiat} footer={<UpdatedAgo updatedAt={market.updatedAt} />} />
      <HistoryCard />
    </>
  )
}

function UpdatedAgo({ updatedAt }: { updatedAt: number }) {
  const { t } = usePreferences()
  const now = useNow(5000)
  const seconds = secondsSince(updatedAt, now)
  return (
    <Muted testID="updated-ago">
      {seconds < 120 ? t('today.updated', { seconds }) : t('today.updatedMinutes', { minutes: Math.floor(seconds / 60) })}
    </Muted>
  )
}

function HistoryCard() {
  const styles = useStyles()
  const { fiat, locale, t } = usePreferences()
  const history = useHistory(fiat)
  if (isGlobalPriceOnly(fiat)) return <Muted testID="no-history">{t('today.noHistory', { fiat })}</Muted>
  if (history.isPending) return <StateView kind="loading" title={t('state.loading')} />
  if (history.isError || !history.data) return null
  const { points, summary } = history.data.data
  const values = downsample(points, 120).map(([, price]) => price)
  return (
    <Card testID="history-card">
      <Text style={styles.heading}>{t('today.chartTitle')}</Text>
      <LineChart accessibilityLabel={t('today.chartTitle')} values={values} />
      <View style={styles.rowBetween}>
        <Muted style={type.numeric}>
          {t('today.chartRange', {
            high: formatRateNumber(summary.max, fiat, locale),
            low: formatRateNumber(summary.min, fiat, locale),
          })}
        </Muted>
        <CoinGeckoAttribution />
      </View>
    </Card>
  )
}

const useStyles = makeStyles((c) => ({
  brand: { ...type.title, color: c.ink },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  heading: { ...type.bodyStrong, color: c.ink },
  rowBetween: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
  safe: { backgroundColor: c.paper, flex: 1 },
  stack: { gap: space.sm },
}))
