import Clipboard from '@react-native-clipboard/clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useIncomingShare, type SharePayload } from 'expo-sharing'
import { useMemo, useState } from 'react'
import { ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { VerdictBlock } from '@/components/status'
import { Banner, Body, Card, Label, Muted, PrimaryButton, screenContent, Segmented, SecondaryButton, Title } from '@/components/ui'
import { makeStyles, radius, space, TOUCH, type, useTheme, type StatusTone } from '@/constants/theme'
import { editableNumber, evaluateDeal, mergeFields, type DealOverrides, type DealStatus } from '@/features/deal/deal-view-model'
import { readerActionFor, type Judgement } from '@/features/deal/judge-offer'
import { parseOffer, type OfferFiat, type OfferSide } from '@/features/deal/parse-offer'
import { isMarketFiat, MARKET_FIATS } from '@/features/market/currencies'
import type { FairBand } from '@/features/market/fair-band'
import type { CoinMarket } from '@/features/market/market-summary'
import { PegWarning } from '@/features/market/peg-warning'
import { RateCard } from '@/features/market/rate-card'
import { useMarket } from '@/features/market/use-market'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatPercent, formatRateCompact, formatSignedPercent, formatTotal, formatUsd, type AppLocale } from '@/utils/format'

const EXAMPLES = ['Vendo 500 usdt a 1.560', 'Compro 200 USDC, pago 1745 c/u', 'Vendo 1000 usdt a 1.420, solo hoy']
const LOCAL_EXAMPLES: Partial<Record<OfferFiat, readonly string[]>> = {
  BOB: ['Vendo 100 usdt a 12,5', 'Compro 200 USDC, pago 12 c/u', 'Vendo 1000 usdt a 10,5, solo hoy'],
  UYU: ['Vendo 100 usdt a 41,5', 'Compro 200 USDC, pago 41 c/u', 'Vendo 1000 usdt a 36, solo hoy'],
}

export function CheckDealScreen() {
  const styles = useStyles()
  const { c } = useTheme()
  const router = useRouter()
  const params = useLocalSearchParams<{ text?: string; shared?: string }>()
  const { fiat: preferredFiat, locale, t } = usePreferences()
  const [text, setText] = useState(params.text ?? '')
  const [overrides, setOverrides] = useState<DealOverrides>({})
  const incoming = sharedTextFrom(useIncomingShare().sharedPayloads) ?? params.text
  const [sharedText, setSharedText] = useState<string | undefined>(undefined)

  // A new shared message replaces whatever was there (state reset during render, not in an effect).
  if (incoming && incoming !== sharedText) {
    setSharedText(incoming)
    setText(incoming)
    setOverrides({})
  }

  const parsed = useMemo(() => parseOffer(text, { defaultFiat: preferredFiat }), [text, preferredFiat])
  const fields = mergeFields(parsed, overrides, preferredFiat)
  const market = useMarket(isMarketFiat(fields.fiat) ? fields.fiat : preferredFiat)
  const coin = fields.asset === 'USDC' ? market.usdc : market.usdt
  const band = isMarketFiat(fields.fiat) ? coin.band : null
  const { status, judgement } = evaluateDeal(fields, band)
  // Witness applies when the reader receives the dollars (the other side sells).
  const witnessParams =
    status === 'judged' && fields.amount !== null && fields.amount > 0 && readerActionFor(fields.side) === 'buy'
      ? {
          amount: String(Number(fields.amount.toFixed(6))),
          asset: fields.asset === 'USDC' ? 'USDC' : 'USDT',
          fiat: fields.fiat,
          rate: fields.rate !== null ? String(fields.rate) : '',
        }
      : null
  const openWitness = () =>
    witnessParams && router.push({ params: witnessParams, pathname: '/witness-request' })
  const hasInput = text.trim().length > 0

  const changeText = (next: string) => {
    setText(next)
    setOverrides({})
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={screenContent} keyboardShouldPersistTaps="handled">
        <Title>{t('check.title')}</Title>
        <Body style={styles.subtitle}>{t('check.subtitle')}</Body>
        {params.shared && sharedText ? <Banner tone="info">{t('check.share')}</Banner> : null}

        <Card>
          <Label>{t('check.inputLabel')}</Label>
          <TextInput
            accessibilityLabel={t('check.inputLabel')}
            multiline
            onChangeText={changeText}
            placeholder={t('check.inputPlaceholder')}
            placeholderTextColor={c.inkMuted}
            style={styles.input}
            testID="offer-input"
            value={text}
          />
          <View style={styles.row}>
            <View style={styles.flex}>
              <SecondaryButton
                label={t('check.paste')}
                onPress={() => void Clipboard.getString().then((value) => value && changeText(value))}
                testID="paste"
              />
            </View>
            <View style={styles.flex}>
              <SecondaryButton label={t('check.clear')} onPress={() => changeText('')} testID="clear" />
            </View>
          </View>
          {!hasInput ? (
            <View style={styles.examples}>
              <Muted>{t('check.examples')}</Muted>
              {(LOCAL_EXAMPLES[preferredFiat] ?? EXAMPLES).map((example, index) => (
                <SecondaryButton key={example} label={example} onPress={() => changeText(example)} testID={`example-${index}`} />
              ))}
            </View>
          ) : null}
        </Card>

        {hasInput ? (
          <>
            <VerdictSection
              amountAsset={fields.asset === 'USD' ? 'USD' : fields.asset}
              band={band}
              coin={coin}
              fiat={fields.fiat}
              judgement={judgement}
              locale={locale}
              rate={fields.rate}
              status={status}
            />
            {status === 'judged' && witnessParams ? (
              <PrimaryButton
                label={judgement.verdict === 'too-good' ? t('check.witness') : t('check.witnessPayment')}
                onPress={openWitness}
                testID="witness-cta"
              />
            ) : status === 'judged' && judgement.verdict === 'too-good' ? (
              <Muted>{t('check.witnessSellSide')}</Muted>
            ) : null}
            <Card testID="understood-card">
              <Text style={styles.heading}>{t('check.understood')}</Text>
              <Muted>{t('check.understoodHelp')}</Muted>
              {parsed.notes.map((note) => (
                <Banner key={note} tone="info">
                  {t(`check.note.${note}`, { fiat: fields.fiat })}
                </Banner>
              ))}

              <Label>{t('check.side')}</Label>
              <Segmented<OfferSide | 'unknown'>
                accessibilityLabel={t('check.side')}
                onChange={(value) => setOverrides((current) => ({ ...current, side: value === 'unknown' ? null : value }))}
                options={[
                  { label: t('check.sideSells'), value: 'sell' },
                  { label: t('check.sideBuys'), value: 'buy' },
                ]}
                testIDPrefix="side"
                value={fields.side ?? 'unknown'}
              />

              <View style={styles.row}>
                <NumberField
                  label={`${t('check.amount')} (${fields.asset})`}
                  missing={t('check.missing')}
                  onChange={(amountText) => setOverrides((current) => ({ ...current, amountText }))}
                  testID="field-amount"
                  value={overrides.amountText ?? editableNumber(parsed.amount, locale)}
                />
                <NumberField
                  label={`${t('check.rate')} (${fields.fiat})`}
                  missing={t('check.missing')}
                  onChange={(rateText) => setOverrides((current) => ({ ...current, rateText }))}
                  testID="field-rate"
                  value={overrides.rateText ?? editableNumber(parsed.rate, locale)}
                />
              </View>

              <Label>{t('check.asset')}</Label>
              <Segmented
                accessibilityLabel={t('check.asset')}
                onChange={(asset) => setOverrides((current) => ({ ...current, asset }))}
                options={[
                  { label: 'USDT', value: 'USDT' },
                  { label: 'USDC', value: 'USDC' },
                ]}
                testIDPrefix="deal-asset"
                value={fields.asset === 'USD' ? 'USDT' : fields.asset}
              />
              <Label>{t('check.fiat')}</Label>
              <Segmented<OfferFiat>
                accessibilityLabel={t('check.fiat')}
                dense
                onChange={(fiat) => setOverrides((current) => ({ ...current, fiat }))}
                options={MARKET_FIATS.map((value) => ({ label: value, value }))}
                testIDPrefix="deal-fiat"
                value={fields.fiat}
              />
            </Card>

          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

/** First plain-text (or link) payload shared into the app from another app. */
function sharedTextFrom(payloads: readonly SharePayload[]) {
  const payload = payloads.find((item) => item.shareType === 'text' || item.shareType === 'url')
  const value = payload?.value.trim()
  return value ? value : undefined
}

function NumberField({
  label,
  value,
  onChange,
  missing,
  testID,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  missing: string
  testID: string
}) {
  const styles = useStyles()
  const { c } = useTheme()
  const empty = value.trim() === ''
  return (
    <View style={styles.flex}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        inputMode="decimal"
        keyboardType="decimal-pad"
        onChangeText={onChange}
        placeholder={missing}
        placeholderTextColor={c.danger}
        style={[styles.field, empty && { borderColor: c.danger }]}
        testID={testID}
        value={value}
      />
    </View>
  )
}

/** Brand kit: Fair uses real-dollars, Expensive short-amount, Too good fake-token. */
const VERDICT_ART = { expensive: 'short-amount', fair: 'real-dollars', 'too-good': 'fake-token' } as const
const VERDICT_TONE: Record<'fair' | 'expensive' | 'too-good', StatusTone> = { expensive: 'caution', fair: 'verified', 'too-good': 'danger' }

function VerdictSection({
  status,
  judgement,
  band,
  coin,
  fiat,
  rate,
  amountAsset,
  locale,
}: {
  status: DealStatus
  judgement: Judgement
  band: FairBand | null
  coin: CoinMarket
  fiat: OfferFiat
  rate: number | null
  amountAsset: string
  locale: AppLocale
}) {
  const styles = useStyles()
  const { t } = usePreferences()

  if (status !== 'judged') {
    const body =
      status === 'needs-rate' ? t('check.verdictBody.no-rate') : status === 'needs-market' ? t('check.verdictBody.incomplete') : t('check.verdictBody.pickSide')
    const title = status === 'needs-rate' ? t('check.verdict.no-rate') : status === 'needs-market' ? t('check.verdict.incomplete') : t('check.side')
    return (
      <Card testID="verdict-pending">
        <Label>{t('check.verdictTitle')}</Label>
        <Text style={styles.heading}>{title}</Text>
        <Body>{body}</Body>
      </Card>
    )
  }

  const verdict = judgement.verdict as 'fair' | 'expensive' | 'too-good'
  const buying = judgement.readerAction === 'buy'
  const rateText = rate !== null ? formatRateCompact(rate, fiat, locale) : ''
  const gap = judgement.vsAnchor ?? judgement.gapToBand ?? 0
  const percent = formatPercent(gap, locale, 0)
  const sentence =
    verdict === 'fair'
      ? t('check.sentence.fair', { rate: rateText })
      : verdict === 'expensive'
        ? t(buying ? 'check.sentence.expensiveBuy' : 'check.sentence.expensiveSell', { percent, rate: rateText })
        : t(buying ? 'check.sentence.tooGoodBuy' : 'check.sentence.tooGoodSell', { percent, rate: rateText })

  return (
    <>
      <VerdictBlock
        art={VERDICT_ART[verdict]}
        artSize={96}
        feedbackKey={verdict}
        sentence={sentence}
        settleMs={400}
        testID={`verdict-${verdict}`}
        tone={VERDICT_TONE[verdict]}
        why={
          <>
            <Card testID="verdict-details">
              {verdict === 'too-good' ? <Body>{t('check.scamBody')}</Body> : null}
              {verdict !== 'fair' && judgement.gapToBandTotal !== null && judgement.gapToBand !== null ? (
                <Body strong style={type.numeric} testID="gap-total">
                  {t('check.gapTotal', {
                    percent: formatSignedPercent(judgement.gapToBand, locale),
                    total: formatTotal(Math.abs(judgement.gapToBandTotal), fiat, locale),
                  })}
                </Body>
              ) : null}
              {judgement.vsAnchor !== null ? <Muted style={type.numeric}>{t('check.vsAnchor', { percent: formatSignedPercent(judgement.vsAnchor, locale) })}</Muted> : null}
              {judgement.vsExchanges !== null ? (
                <Muted style={type.numeric}>{t('check.vsExchanges', { percent: formatSignedPercent(judgement.vsExchanges, locale) })}</Muted>
              ) : null}
            </Card>
            {band ? <RateCard asset={amountAsset === 'USD' ? 'USDT' : amountAsset} coin={coin} fiat={fiat} offer={rate} testID="deal-rate-card" /> : null}
          </>
        }
        word={t(`check.verdict.${verdict}`)}
      />
      <PegWarning asset={amountAsset === 'USD' ? 'USDT' : amountAsset} priceUsd={coin.priceUsd} />
      {/* The verdict sentence quotes the fair price, so the credit stays visible with Why? closed. */}
      <CoinGeckoAttribution />
      {judgement.totalFiat !== null && judgement.totalUsd !== null ? (
        <Card testID="deal-totals">
          <View style={styles.totals}>
            <Total label={buying ? t('check.youPay') : t('check.youGet')} value={formatTotal(judgement.totalFiat, fiat, locale)} />
            <Total label={buying ? t('check.youGet') : t('check.youSend')} value={formatUsd(judgement.totalUsd, amountAsset, locale)} />
          </View>
        </Card>
      ) : null}
    </>
  )
}

function Total({ label, value }: { label: string; value: string }) {
  const styles = useStyles()
  return (
    <View style={styles.total}>
      <Label>{label}</Label>
      <Text style={styles.totalValue}>{value}</Text>
    </View>
  )
}

const useStyles = makeStyles((c) => ({
  examples: { gap: space.sm, marginTop: space.sm },
  field: {
    ...type.amount,
    backgroundColor: c.card,
    borderColor: c.controlBorder,
    borderRadius: radius.input,
    borderWidth: 1.5,
    color: c.ink,
    minHeight: TOUCH + 8,
    paddingHorizontal: space.md,
  },
  flex: { flex: 1, gap: space.xs },
  heading: { ...type.title, color: c.ink },
  input: {
    ...type.body,
    backgroundColor: c.paper,
    borderColor: c.controlBorder,
    borderRadius: radius.input,
    borderWidth: 1.5,
    color: c.ink,
    minHeight: 96,
    padding: space.md,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: space.md },
  safe: { backgroundColor: c.paper, flex: 1 },
  subtitle: { color: c.inkMuted },
  total: { flexGrow: 1, gap: space.xs, minWidth: 140 },
  totalValue: { ...type.amount, color: c.ink },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
}))
