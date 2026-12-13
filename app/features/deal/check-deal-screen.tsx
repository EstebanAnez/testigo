import Clipboard from '@react-native-clipboard/clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useIncomingShare, type SharePayload } from 'expo-sharing'
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { Banner, Card, Label, Muted, PrimaryButton, Segmented, SecondaryButton } from '@/components/ui'
import { colors, font, radius, space, TOUCH } from '@/constants/theme'
import { editableNumber, evaluateDeal, mergeFields, type DealOverrides, type DealStatus } from '@/features/deal/deal-view-model'
import { readerActionFor, type Judgement } from '@/features/deal/judge-offer'
import { parseOffer, type OfferFiat, type OfferSide } from '@/features/deal/parse-offer'
import { isMarketFiat, MARKET_FIATS } from '@/features/market/currencies'
import type { FairBand } from '@/features/market/fair-band'
import { useMarket } from '@/features/market/use-market'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatRate, formatSignedPercent, formatTotal, formatUsd, type AppLocale } from '@/utils/format'

const EXAMPLES = ['Vendo 500 usdt a 1.560', 'Compro 200 USDC, pago 1745 c/u', 'Vendo 1000 usdt a 1.420, solo hoy']

export function CheckDealScreen() {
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
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t('check.title')}</Text>
        <Text style={styles.subtitle}>{t('check.subtitle')}</Text>
        {params.shared && sharedText ? <Banner tone="info">{t('check.share')}</Banner> : null}

        <Card>
          <Label>{t('check.inputLabel')}</Label>
          <TextInput
            accessibilityLabel={t('check.inputLabel')}
            multiline
            onChangeText={changeText}
            placeholder={t('check.inputPlaceholder')}
            placeholderTextColor={colors.textMuted}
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
              {EXAMPLES.map((example, index) => (
                <SecondaryButton key={example} label={example} onPress={() => changeText(example)} testID={`example-${index}`} />
              ))}
            </View>
          ) : null}
        </Card>

        {hasInput ? (
          <>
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
                onChange={(fiat) => setOverrides((current) => ({ ...current, fiat }))}
                options={MARKET_FIATS.map((value) => ({ label: value, value }))}
                testIDPrefix="deal-fiat"
                value={fields.fiat}
              />
            </Card>

            <VerdictCard
              amountAsset={fields.asset === 'USD' ? 'USD' : fields.asset}
              band={band}
              fiat={fields.fiat}
              judgement={judgement}
              locale={locale}
              status={status}
            />

            {status === 'judged' && judgement.verdict === 'too-good' ? (
              <Card style={styles.scam} testID="scam-warning">
                <Text style={[styles.heading, { color: colors.danger }]}>{t('check.scamTitle')}</Text>
                <Text style={styles.body}>{t('check.scamBody')}</Text>
                {witnessParams ? (
                  <PrimaryButton label={t('check.witness')} onPress={openWitness} testID="witness-cta" tone="danger" />
                ) : (
                  <Muted>{t('check.witnessSellSide')}</Muted>
                )}
              </Card>
            ) : status === 'judged' && witnessParams ? (
              <SecondaryButton label={t('check.witnessPayment')} onPress={openWitness} testID="witness-cta" />
            ) : null}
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
        placeholderTextColor={colors.danger}
        style={[styles.field, empty && { borderColor: colors.danger }]}
        testID={testID}
        value={value}
      />
    </View>
  )
}

const VERDICT_STYLE = {
  expensive: { bg: colors.expensive, soft: colors.expensiveSoft },
  fair: { bg: colors.fair, soft: colors.fairSoft },
  'too-good': { bg: colors.danger, soft: colors.dangerSoft },
} as const

function VerdictCard({
  status,
  judgement,
  band,
  fiat,
  amountAsset,
  locale,
}: {
  status: DealStatus
  judgement: Judgement
  band: FairBand | null
  fiat: OfferFiat
  amountAsset: string
  locale: AppLocale
}) {
  const { t } = usePreferences()

  if (status !== 'judged') {
    const body =
      status === 'needs-rate'
        ? t('check.verdictBody.no-rate')
        : status === 'needs-market'
          ? t('check.verdictBody.incomplete')
          : t('check.verdictBody.pickSide')
    const title = status === 'needs-rate' ? t('check.verdict.no-rate') : status === 'needs-market' ? t('check.verdict.incomplete') : t('check.side')
    return (
      <Card testID="verdict-pending">
        <Label>{t('check.verdictTitle')}</Label>
        <Text style={styles.heading}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </Card>
    )
  }

  const verdict = judgement.verdict as 'fair' | 'expensive' | 'too-good'
  const palette = VERDICT_STYLE[verdict]
  const buying = judgement.readerAction === 'buy'
  const gap = judgement.gapToBandPerUnit !== null ? formatRate(Math.abs(judgement.gapToBandPerUnit), fiat, locale) : ''
  const body =
    verdict === 'fair'
      ? t('check.verdictBody.fair')
      : verdict === 'expensive'
        ? t(buying ? 'check.verdictBody.expensiveBuy' : 'check.verdictBody.expensiveSell', { gap })
        : t(buying ? 'check.verdictBody.tooGoodBuy' : 'check.verdictBody.tooGoodSell', { gap })

  return (
    <Card style={{ backgroundColor: palette.soft, borderColor: palette.bg, borderWidth: 2 }} testID={`verdict-${verdict}`}>
      <Label>{t('check.verdictTitle')}</Label>
      <View style={[styles.verdictPill, { backgroundColor: palette.bg }]}>
        <Text style={styles.verdictText}>{t(`check.verdict.${verdict}`)}</Text>
      </View>
      <Text style={styles.body}>{body}</Text>

      {judgement.totalFiat !== null && judgement.totalUsd !== null ? (
        <View style={styles.totals}>
          <Total
            label={buying ? t('check.youPay') : t('check.youGet')}
            value={formatTotal(judgement.totalFiat, fiat, locale)}
          />
          <Total
            label={buying ? t('check.youGet') : t('check.youSend')}
            value={formatUsd(judgement.totalUsd, amountAsset, locale)}
          />
        </View>
      ) : null}

      {verdict !== 'fair' && judgement.gapToBandTotal !== null && judgement.gapToBand !== null ? (
        <Text style={styles.bodyStrong} testID="gap-total">
          {t('check.gapTotal', {
            percent: formatSignedPercent(judgement.gapToBand, locale),
            total: formatTotal(Math.abs(judgement.gapToBandTotal), fiat, locale),
          })}
        </Text>
      ) : null}
      {band ? (
        <Muted>
          {t('check.fairRange', { high: formatRate(band.high, fiat, locale), low: formatRate(band.low, fiat, locale) })}
        </Muted>
      ) : null}
      {judgement.vsAnchor !== null ? (
        <Muted>{t('check.vsAnchor', { percent: formatSignedPercent(judgement.vsAnchor, locale) })}</Muted>
      ) : null}
      {judgement.vsExchanges !== null ? (
        <Muted>{t('check.vsExchanges', { percent: formatSignedPercent(judgement.vsExchanges, locale) })}</Muted>
      ) : null}
      <CoinGeckoAttribution />
    </Card>
  )
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.flex}>
      <Label>{label}</Label>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.totalValue}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { ...font.body, color: colors.text },
  bodyStrong: { ...font.bodyStrong, color: colors.text },
  content: { gap: space.lg, padding: space.lg, paddingBottom: space.xxl },
  examples: { gap: space.sm, marginTop: space.sm },
  field: {
    ...font.heading,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    color: colors.text,
    minHeight: TOUCH + 4,
    paddingHorizontal: space.md,
  },
  flex: { flex: 1, gap: space.xs },
  heading: { ...font.heading, color: colors.text },
  input: {
    ...font.body,
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    color: colors.text,
    minHeight: 96,
    padding: space.md,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: space.md },
  safe: { backgroundColor: colors.bg, flex: 1 },
  scam: { backgroundColor: colors.dangerSoft, borderColor: colors.danger, borderWidth: 2 },
  subtitle: { ...font.body, color: colors.textMuted },
  title: { ...font.title, color: colors.text },
  totalValue: { ...font.title, color: colors.text },
  totals: { flexDirection: 'row', gap: space.md, marginVertical: space.xs },
  verdictPill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm },
  verdictText: { ...font.heading, color: colors.onPrimary },
})
