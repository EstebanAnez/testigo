import { useState } from 'react'
import { LayoutChangeEvent, Text, View } from 'react-native'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { Banner, Card, Hairline, Label, Muted } from '@/components/ui'
import { makeStyles, radius, space, type, useTheme } from '@/constants/theme'
import type { OfferFiat } from '@/features/deal/parse-offer'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatPercent, formatRate, formatRateNumber, formatSignedPercent } from '@/utils/format'
import { bandBarLayout } from './band-bar'
import { isGlobalPriceOnly } from './currencies'
import type { CoinMarket } from './market-summary'
import { pegStatus } from './peg'

/**
 * The fair rate (CoinGecko price) in amount size, the fair band as a horizontal bar with the
 * CoinGecko price and, when given, the offer marked on it, then the local exchange evidence.
 */
export function RateCard({
  asset,
  fiat,
  coin,
  offer = null,
  footer,
  testID = 'rate-card',
}: {
  asset: string
  fiat: OfferFiat
  coin: CoinMarket
  offer?: number | null
  footer?: React.ReactNode
  testID?: string
}) {
  const styles = useStyles()
  const { locale, t } = usePreferences()
  const band = coin.band
  if (!band) return null

  const globalOnly = isGlobalPriceOnly(fiat) && band.evidenceCount === 0
  let widened: string | null = null
  if (globalOnly) widened = t('today.bandGlobalOnly', { fiat })
  else if (band.evidenceCount === 0) widened = t('today.bandNoEvidence')
  else if (band.evidenceCount < 3) widened = t(band.evidenceCount === 1 ? 'today.bandWider' : 'today.bandWiderPlural', { count: band.evidenceCount })

  const spread = band.evidenceMin !== null && band.evidenceMax !== null && coin.quotes.length > 1 ? band.evidenceMax / band.evidenceMin - 1 : null

  return (
    <Card testID={testID}>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <Label>
            {t('rate.fairPrice')} · {t('rate.perAsset', { asset })}
          </Label>
          <Text style={styles.amount} testID="anchor-price">
            {coin.anchor !== null ? formatRate(coin.anchor, fiat, locale) : '—'}
          </Text>
          {pegStatus(coin.priceUsd) === 'on' ? <Muted testID="peg-on">{t('peg.on')}</Muted> : null}
        </View>
        {coin.change24h !== null ? (
          <Text style={styles.change}>{t('today.change24h', { percent: formatSignedPercent(coin.change24h / 100, locale) })}</Text>
        ) : null}
      </View>

      <BandBar anchor={coin.anchor} fiat={fiat} high={band.high} low={band.low} offer={offer} />
      <View style={styles.rangeRow}>
        <Text style={styles.rangeValue} testID="fair-band">
          {formatRateNumber(band.low, fiat, locale)} – {formatRateNumber(band.high, fiat, locale)}
        </Text>
        <Muted>{t('today.bandLabel')}</Muted>
      </View>
      <Muted>{t(globalOnly ? 'today.bandHelpGlobal' : 'today.bandHelp', { margin: formatPercent(band.margin, locale) })}</Muted>
      {widened ? <Banner tone="info">{widened}</Banner> : null}

      <Hairline />
      {globalOnly ? null : <Text style={styles.sectionTitle}>{t('today.evidenceTitle')}</Text>}
      {coin.quotes.length === 0 && !globalOnly ? <Text style={styles.body}>{t('today.evidenceEmpty', { asset, fiat })}</Text> : null}
      {coin.quotes.map((quote) => (
        <View key={quote.exchangeId} style={styles.quote} testID={`quote-${quote.exchangeId}`}>
          <Text style={[styles.bodyStrong, styles.flex]}>{quote.exchange}</Text>
          <View style={styles.quoteRight}>
            <Text style={styles.quotePrice}>{formatRate(quote.price, fiat, locale)}</Text>
            {coin.anchor !== null ? <Muted style={type.numeric}>{formatSignedPercent(quote.price / coin.anchor - 1, locale)}</Muted> : null}
          </View>
        </View>
      ))}
      {band.premium !== null ? (
        <Text style={styles.body}>
          {t('today.premium', {
            direction: t(band.premium >= 0 ? 'today.premiumAbove' : 'today.premiumBelow'),
            percent: formatPercent(band.premium, locale),
          })}
        </Text>
      ) : null}
      {spread !== null ? <Muted>{t('today.spread', { percent: formatPercent(spread, locale, 2) })}</Muted> : null}
      {coin.silentExchanges.length > 0 ? <Muted>{t('today.evidenceSilent', { names: coin.silentExchanges.join(', ') })}</Muted> : null}
      <View style={styles.footer}>
        {footer}
        <CoinGeckoAttribution />
      </View>
    </Card>
  )
}

const BAR_HEIGHT = 12

function BandBar({ low, high, anchor, offer, fiat }: { low: number; high: number; anchor: number | null; offer: number | null; fiat: OfferFiat }) {
  const styles = useStyles()
  const { c } = useTheme()
  const { locale, t } = usePreferences()
  const [width, setWidth] = useState(0)
  const layout = bandBarLayout(low, high, anchor, offer)
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)
  const offerLabel = offer !== null ? `${t('rate.offer')} ${formatRateNumber(offer, fiat, locale)}` : null
  // Keep the offer label inside the bar: anchor it left, centered or right depending on position.
  const labelAlign = layout.offer === null ? 'center' : layout.offer < 0.2 ? 'left' : layout.offer > 0.8 ? 'right' : 'center'

  return (
    <View
      accessibilityLabel={`${t('rate.barLabel', { high: formatRate(high, fiat, locale), low: formatRate(low, fiat, locale) })}${offerLabel ? `. ${offerLabel}` : ''}`}
      accessible
      onLayout={onLayout}
      style={styles.bar}
      testID="band-bar"
    >
      {offerLabel && width > 0 && layout.offer !== null ? (
        <Text
          style={[
            styles.offerLabel,
            labelAlign === 'left'
              ? { left: 0 }
              : labelAlign === 'right'
                ? { right: 0 }
                : { left: Math.max(0, layout.offer * width - 60), textAlign: 'center', width: 120 },
          ]}
          testID="band-offer-label"
        >
          {offerLabel}
        </Text>
      ) : null}
      <View style={styles.track}>
        <View style={[styles.band, { left: `${layout.bandStart * 100}%`, width: `${(layout.bandEnd - layout.bandStart) * 100}%` }]} />
        {layout.anchor !== null ? <View style={[styles.anchorTick, { left: `${layout.anchor * 100}%` }]} /> : null}
        {layout.offer !== null ? <View style={[styles.offerTick, { backgroundColor: c.ink, left: `${layout.offer * 100}%` }]} /> : null}
      </View>
    </View>
  )
}

const useStyles = makeStyles((c) => ({
  amount: { ...type.amount, color: c.ink },
  anchorTick: { backgroundColor: c.brand, height: BAR_HEIGHT + 8, marginLeft: -1, position: 'absolute', top: -4, width: 2 },
  band: { backgroundColor: c.brandTint, borderColor: c.brand, borderRadius: radius.pill, borderWidth: 1.5, height: BAR_HEIGHT, position: 'absolute' },
  bar: { justifyContent: 'flex-end', minHeight: BAR_HEIGHT + 32, paddingTop: 24 },
  body: { ...type.body, color: c.ink },
  bodyStrong: { ...type.bodyStrong, color: c.ink },
  change: { ...type.caption, ...type.numeric, color: c.inkMuted },
  flex: { flex: 1, gap: space.xs },
  footer: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
  headRow: { alignItems: 'flex-end', flexDirection: 'row', gap: space.md },
  offerLabel: { ...type.caption, ...type.numeric, color: c.ink, fontFamily: type.label.fontFamily, position: 'absolute', top: 0 },
  offerTick: { borderRadius: 2, height: BAR_HEIGHT + 12, marginLeft: -2, position: 'absolute', top: -6, width: 4 },
  quote: { alignItems: 'center', borderTopColor: c.hairline, borderTopWidth: 1, flexDirection: 'row', gap: space.md, minHeight: 56, paddingVertical: space.sm },
  quotePrice: { ...type.bodyStrong, ...type.numeric, color: c.ink },
  quoteRight: { alignItems: 'flex-end', gap: 2 },
  rangeRow: { alignItems: 'baseline', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
  rangeValue: { ...type.bodyStrong, ...type.numeric, color: c.ink },
  sectionTitle: { ...type.bodyStrong, color: c.ink },
  track: { backgroundColor: c.hairline, borderRadius: radius.pill, height: BAR_HEIGHT },
}))
