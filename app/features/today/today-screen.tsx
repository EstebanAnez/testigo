import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { LineChart } from '@/components/line-chart'
import { Banner, Card, Label, Muted, PrimaryButton, Segmented, SecondaryButton, StateView } from '@/components/ui'
import { colors, font, space } from '@/constants/theme'
import { MARKET_FIATS } from '@/features/market/currencies'
import { downsample, type CoinMarket } from '@/features/market/market-summary'
import { useHistory, useMarket, type MarketState } from '@/features/market/use-market'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatPercent, formatRate, formatRateNumber, formatSignedPercent, secondsSince } from '@/utils/format'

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
  const router = useRouter()
  const { fiat, setFiat, locale, setLocale, t } = usePreferences()
  const [asset, setAsset] = useState<Asset>('USDT')
  const market = useMarket(fiat)
  const coin = asset === 'USDT' ? market.usdt : market.usdc

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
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

  if (market.loading) return <StateView kind="loading" title={t('state.loading')} />
  if (!market.hasData && market.problem) {
    if (market.problem.kind === 'offline') {
      return <StateView action={retry} body={t('state.offlineBody')} kind="offline" title={t('state.offlineTitle')} />
    }
    if (market.problem.kind === 'empty') {
      return <StateView body={t('state.emptyBody')} kind="empty" title={t('state.emptyTitle', { fiat })} />
    }
    return (
      <StateView
        action={retry}
        body={t('state.errorBody', { code: market.problem.code })}
        kind="error"
        title={t('state.errorTitle')}
      />
    )
  }
  if (!coin.band) {
    return <StateView body={t('state.emptyBody')} kind="empty" title={t('state.emptyTitle', { fiat: `${asset}/${fiat}` })} />
  }

  return (
    <>
      {market.problem ? <Banner tone="warning">{t('state.stale')}</Banner> : null}
      <RateCard asset={asset} coin={coin} updatedAt={market.updatedAt} />
      <HistoryCard />
      <EvidenceCard asset={asset} coin={coin} />
    </>
  )
}

function RateCard({ asset, coin, updatedAt }: { asset: Asset; coin: CoinMarket; updatedAt: number }) {
  const { fiat, locale, t } = usePreferences()
  const now = useNow(5000)
  const band = coin.band!
  const seconds = secondsSince(updatedAt, now)
  const updated =
    seconds < 120 ? t('today.updated', { seconds }) : t('today.updatedMinutes', { minutes: Math.floor(seconds / 60) })

  let widened: string | null = null
  if (band.evidenceCount === 0) widened = t('today.bandNoEvidence')
  else if (band.evidenceCount < 3)
    widened = t(band.evidenceCount === 1 ? 'today.bandWider' : 'today.bandWiderPlural', { count: band.evidenceCount })

  return (
    <Card testID="rate-card">
      <Text style={styles.subtitle}>{t('today.subtitle', { asset, fiat })}</Text>
      <Label>{t('today.bandLabel')}</Label>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.hero} testID="fair-band">
        {formatRateNumber(band.low, fiat, locale)} – {formatRateNumber(band.high, fiat, locale)}
      </Text>
      <Muted>{t('today.bandHelp', { margin: formatPercent(band.margin, locale) })}</Muted>
      {widened ? <Banner tone="info">{widened}</Banner> : null}

      <View style={styles.divider} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Label>{t('today.anchorLabel')}</Label>
          <Text style={styles.anchor} testID="anchor-price">
            {coin.anchor !== null ? formatRate(coin.anchor, fiat, locale) : '—'}
          </Text>
        </View>
        {coin.change24h !== null ? (
          <Text style={[styles.change, { color: changeColor(coin.change24h) }]}>
            {t('today.change24h', { percent: formatSignedPercent(coin.change24h / 100, locale) })}
          </Text>
        ) : null}
      </View>
      {band.premium !== null ? (
        <Text style={styles.body}>
          {t('today.premium', {
            direction: t(band.premium >= 0 ? 'today.premiumAbove' : 'today.premiumBelow'),
            percent: formatPercent(band.premium, locale),
          })}
        </Text>
      ) : null}
      <View style={styles.rowBetween}>
        <Muted testID="updated-ago">{updated}</Muted>
        <CoinGeckoAttribution />
      </View>
    </Card>
  )
}

function HistoryCard() {
  const { fiat, locale, t } = usePreferences()
  const history = useHistory(fiat)
  if (history.isPending) return <StateView kind="loading" title={t('state.loading')} />
  if (history.isError || !history.data) return null
  const { points, summary } = history.data.data
  const values = downsample(points, 120).map(([, price]) => price)
  return (
    <Card testID="history-card">
      <Text style={styles.heading}>{t('today.chartTitle')}</Text>
      <LineChart accessibilityLabel={t('today.chartTitle')} values={values} />
      <View style={styles.rowBetween}>
        <Muted>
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

function EvidenceCard({ asset, coin }: { asset: Asset; coin: CoinMarket }) {
  const { fiat, locale, t } = usePreferences()
  const band = coin.band!
  const spread =
    band.evidenceMin !== null && band.evidenceMax !== null && coin.quotes.length > 1
      ? band.evidenceMax / band.evidenceMin - 1
      : null
  return (
    <Card testID="evidence-card">
      <Text style={styles.heading}>{t('today.evidenceTitle')}</Text>
      <Muted>{t('today.evidenceHelp', { asset })}</Muted>
      {coin.quotes.length === 0 ? <Text style={styles.body}>{t('today.evidenceEmpty', { asset, fiat })}</Text> : null}
      {coin.quotes.map((quote) => (
        <View key={quote.exchangeId} style={styles.quote} testID={`quote-${quote.exchangeId}`}>
          <View style={styles.flex}>
            <Text style={styles.bodyStrong}>{quote.exchange}</Text>
            {quote.volumeUsd !== null ? (
              <Muted>
                {t('today.volume', {
                  volume: new Intl.NumberFormat(locale === 'es' ? 'es-AR' : 'en-US', {
                    maximumFractionDigits: 1,
                    notation: 'compact',
                  }).format(quote.volumeUsd),
                })}
              </Muted>
            ) : null}
          </View>
          <View style={styles.quoteRight}>
            <Text style={styles.bodyStrong}>{formatRate(quote.price, fiat, locale)}</Text>
            {coin.anchor !== null ? <Muted>{formatSignedPercent(quote.price / coin.anchor - 1, locale)}</Muted> : null}
          </View>
        </View>
      ))}
      {spread !== null ? <Muted>{t('today.spread', { percent: formatPercent(spread, locale, 2) })}</Muted> : null}
      {coin.silentExchanges.length > 0 ? (
        <Muted>{t('today.evidenceSilent', { names: coin.silentExchanges.join(', ') })}</Muted>
      ) : null}
      <CoinGeckoAttribution />
    </Card>
  )
}

/** change24h is in percent. Anything that rounds to 0.0% is shown neutral, not red or green. */
function changeColor(change24h: number) {
  if (Math.abs(change24h) < 0.05) return colors.textMuted
  return change24h > 0 ? colors.fair : colors.danger
}

const styles = StyleSheet.create({
  anchor: { ...font.heading, color: colors.text },
  body: { ...font.body, color: colors.text },
  bodyStrong: { ...font.bodyStrong, color: colors.text },
  brand: { ...font.title, color: colors.text },
  change: { ...font.bodyStrong },
  content: { gap: space.lg, padding: space.lg, paddingBottom: space.xxl },
  divider: { backgroundColor: colors.border, height: 1, marginVertical: space.xs },
  flex: { flex: 1, gap: 2 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  heading: { ...font.heading, color: colors.text },
  hero: { ...font.hero, color: colors.text },
  quote: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    minHeight: 56,
    paddingVertical: space.sm,
  },
  quoteRight: { alignItems: 'flex-end', gap: 2 },
  row: { alignItems: 'flex-end', flexDirection: 'row', gap: space.md },
  rowBetween: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
  safe: { backgroundColor: colors.bg, flex: 1 },
  stack: { gap: space.sm },
  subtitle: { ...font.body, color: colors.textMuted },
})
