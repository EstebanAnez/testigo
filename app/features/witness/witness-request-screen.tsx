import { getBase58Decoder } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useKeepAwake } from 'expo-keep-awake'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Illustration } from '@/components/illustrations'
import { QrCode } from '@/components/qr-code'
import { RibbonPattern } from '@/components/ribbon-pattern'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Sheet } from '@/components/sheet'
import { Banner, Body, Card, Muted, PrimaryButton, screenContent, SecondaryButton } from '@/components/ui'
import { fonts, makeStyles, radius, space, type, useTheme } from '@/constants/theme'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { dealFromResult } from '@/features/deals/deals-core'
import { recordDeal } from '@/features/deals/deals-store'
import { judgeErrorKey } from '@/features/judge/judge-errors'
import { formatDecimalString } from '@/utils/format'
import { demoApi, type DemoPayKind } from '@/utils/proxy-client'
import { ACTIVE_CLUSTER, type WitnessAsset } from './cluster-config'
import { savePayment } from './payment-session'
import { useWitnessWatch } from './use-witness-watch'
import { encodeTransferRequestUrl, formatBaseUnits, REQUEST_TTL_MS, toBaseUnits } from './witness-core'
import { ConnectWalletCard, DevnetNote, JudgeBanner, shortAddress, WitnessResultView } from './witness-ui'
import { JUDGE_MAX_TOKENS, normalizeAmount } from './amount'

/** A fresh Solana Pay reference: 32 random bytes, base58 (any 32 bytes are a valid account key). */
function newReference() {
  return getBase58Decoder().decode(crypto.getRandomValues(new Uint8Array(32)))
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

export function WitnessRequestScreen() {
  const params = useLocalSearchParams<{ amount?: string; asset?: string; fiat?: string; rate?: string }>()
  const router = useRouter()
  const styles = useStyles()
  const { c } = useTheme()
  const { t, judgeMode, locale } = usePreferences()
  const { account } = useSeekerWallet()
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const asset: WitnessAsset = params.asset === 'USDC' ? 'USDC' : 'USDT'
  const token = ACTIVE_CLUSTER.real[asset]
  const amount = normalizeAmount(params.amount)
  const [reference, setReference] = useState(newReference)
  const [createdAt, setCreatedAt] = useState(() => Date.now())
  const recipient = account?.address ?? null

  const expected = useMemo(
    () =>
      recipient && amount
        ? { amount: toBaseUnits(amount, token.decimals), mint: token.mint, recipient, reference }
        : null,
    [recipient, amount, token, reference],
  )
  const url = useMemo(
    () =>
      expected
        ? encodeTransferRequestUrl({
            amount: amount!,
            label: 'Testigo',
            message: `Testigo witness: ${amount} ${token.symbol}`,
            recipient: expected.recipient,
            references: [reference],
            splToken: token.mint,
          })
        : null,
    [expected, amount, token, reference],
  )
  const { state, nudge, checkAgain } = useWitnessWatch(expected, createdAt)

  function startOver() {
    setReference(newReference())
    setCreatedAt(Date.now())
  }

  useEffect(() => {
    if (state.phase !== 'found' || state.result.verdict.kind !== 'real' || !recipient) return
    savePayment({
      amount: formatBaseUnits(state.result.verdict.received, token.decimals),
      asset,
      confirmedAt: new Date((state.result.blockTime ?? Date.now() / 1000) * 1000).toISOString(),
      deal: { fiat: params.fiat ?? null, rate: params.rate ? Number(params.rate) : null },
      recipient,
      reference,
      sender: state.result.sender,
      signature: state.result.signature,
      token,
    })
  }, [state, recipient, token, asset, reference, params.fiat, params.rate])

  // Every settled verdict goes to the Deals list on this phone.
  useEffect(() => {
    if (state.phase !== 'found') return
    const deal = dealFromResult(state.result, { asset, expected: amount, now: Date.now(), token })
    if (deal) void recordDeal(deal)
  }, [state, asset, amount, token])

  const paperHeader = (
    <Stack.Screen
      options={{
        contentStyle: { backgroundColor: c.paper },
        headerStyle: { backgroundColor: c.paper },
        headerTintColor: c.ink,
        headerTitleStyle: { color: c.ink, fontFamily: fonts.bold, fontSize: 20 },
      }}
    />
  )

  // Set both ways: after a result, "New request" comes back here and must restore the deep header.
  const deepHeader = (
    <Stack.Screen
      options={{
        contentStyle: { backgroundColor: c.deep },
        headerStyle: { backgroundColor: c.deep },
        headerTintColor: c.onDeep,
        headerTitleStyle: { color: c.onDeep, fontFamily: fonts.bold, fontSize: 20 },
      }}
    />
  )

  if (!account) {
    return (
      <ScrollView contentContainerStyle={screenContent} style={styles.paper}>
        {paperHeader}
        <ConnectWalletCard />
      </ScrollView>
    )
  }
  if (!amount || !expected || !url) {
    return (
      <ScrollView contentContainerStyle={screenContent} style={styles.paper}>
        {paperHeader}
        <Banner tone="danger">{t('witness.amountInvalid')}</Banner>
        <SecondaryButton label={t('witness.back')} onPress={() => router.back()} />
      </ScrollView>
    )
  }

  const settled =
    state.phase === 'found' && (state.result.confirmation === 'confirmed' || state.result.confirmation === 'finalized')
  if (state.phase === 'found' && settled) {
    return (
      <ScrollView contentContainerStyle={screenContent} style={styles.paper}>
        {paperHeader}
        <WitnessResultView
          asset={asset}
          onNew={startOver}
          onReceipt={() => router.push({ params: { reference }, pathname: '/receipt' })}
          requestedAmount={amount}
          result={state.result}
          token={token}
        />
      </ScrollView>
    )
  }

  // Waiting or seen-but-unconfirmed: the deep screen made to be shown to the other person.
  const qrSize = Math.min(width - space.lg * 2 - space.xl * 2, 360)
  const step = state.phase === 'found' ? 2 : 0
  return (
    // The scroll area stops above the system navigation bar, so no line ever sits under the gesture handle.
    <View style={[styles.deep, { paddingBottom: insets.bottom }]}>
      <ScrollView contentContainerStyle={[screenContent, styles.deepContent]} style={styles.deep}>
        {deepHeader}
        <KeepAwake />
        <StatusBar style="light" />
        <JudgeBanner onDeep />
        <View style={styles.amountBlock}>
          <Text style={styles.amount} testID="qr-amount">
            {formatDecimalString(amount, locale)} {token.symbol}
          </Text>
          <Text style={styles.tokenName}>{token.name}</Text>
          {token.symbol !== asset ? (
            <Text style={styles.standsIn} testID="qr-stands-in">
              {t('witness.standsIn', { asset })}
            </Text>
          ) : null}
        </View>
        <View style={styles.qrBand}>
          <RibbonPattern onDeep />
          <View style={styles.qrTile} testID="witness-qr-card">
            <QrCode size={qrSize} testID="witness-qr" value={url} />
          </View>
        </View>
        <Text style={styles.showHint}>{t('witness.showToOther')}</Text>

        {state.phase === 'expired' ? (
          <Card testID="witness-expired">
            <Text style={styles.heading}>{t('witness.expiredTitle')}</Text>
            <Body>{t('witness.expiredBody')}</Body>
            <SecondaryButton label={t('witness.checkAgain')} onPress={checkAgain} testID="check-again" />
            <PrimaryButton label={t('witness.newRequest')} onPress={startOver} testID="new-request" />
          </Card>
        ) : (
          <StatusSteps
            attempts={state.phase === 'waiting' ? state.attempts : 0}
            createdAt={createdAt}
            lastError={state.phase === 'waiting' && state.lastError}
            step={step}
          />
        )}

        {judgeMode && state.phase === 'waiting' ? (
          <JudgeSheet amount={amount} onSent={nudge} recipient={expected.recipient} reference={reference} />
        ) : null}

        <View style={styles.meta}>
          <Text style={styles.metaText}>{t('witness.scanHint', { wallet: shortAddress(expected.recipient) })}</Text>
          <DevnetNote onDeep />
          <Text style={styles.metaText}>{t('witness.referenceLabel')}</Text>
          <Text selectable style={styles.reference} testID="witness-reference">
            {reference}
          </Text>
        </View>
      </ScrollView>
    </View>
  )
}

function KeepAwake() {
  useKeepAwake()
  return null
}

const STEP_KEYS = [
  'witness.step.waiting',
  'witness.step.detected',
  'witness.step.confirming',
  'witness.step.confirmed',
] as const

/** Live status line: Waiting for payment… → Payment detected → Confirming → Confirmed. */
function StatusSteps({
  step,
  createdAt,
  attempts,
  lastError,
}: {
  step: number
  createdAt: number
  attempts: number
  lastError: boolean
}) {
  const styles = useStyles()
  const { t } = usePreferences()
  const now = useNow(1000)
  const { fontScale, width } = useWindowDimensions()
  // Four columns only when each label has room for its longest word; otherwise one step per line.
  const columns = width / Math.max(fontScale, 1) >= 380 && fontScale <= 1.3
  const left = Math.max(0, REQUEST_TTL_MS - (now - createdAt))
  const minutes = Math.floor(left / 60_000)
  const seconds = Math.floor((left % 60_000) / 1000)
  return (
    <View accessibilityLiveRegion="polite" style={styles.steps} testID="witness-waiting">
      <View style={styles.stepHead}>
        <Illustration name="waiting" scheme="dark" size={96} />
        <Text style={styles.stepNow} testID="witness-step">
          {t(STEP_KEYS[step]!)}
        </Text>
      </View>
      <View style={columns ? styles.stepRow : styles.stepList}>
        {STEP_KEYS.map((key, index) => (
          <View key={key} style={columns ? styles.stepItem : styles.stepLine}>
            <View style={[styles.stepDot, index <= step ? styles.stepDotOn : null]} />
            <Text
              style={[
                styles.stepLabel,
                columns ? null : styles.stepLabelLine,
                index === step ? styles.stepLabelOn : null,
              ]}
            >
              {t(key)}
            </Text>
          </View>
        ))}
      </View>
      {step === 0 ? (
        <Text style={styles.metaText}>
          {t('witness.expiresIn', { time: `${minutes}:${String(seconds).padStart(2, '0')}` })} ·{' '}
          {t('witness.checks', { count: attempts })}
        </Text>
      ) : null}
      {lastError ? <Text style={styles.metaText}>{t('witness.rpcRetry')}</Text> : null}
      <Text style={styles.metaText}>{t('witness.keepOpen')}</Text>
    </View>
  )
}

/** Judge mode: the proxy's demo payer pays this request as an honest buyer, a scammer, or short. */
function JudgeSheet({
  amount,
  recipient,
  reference,
  onSent,
}: {
  amount: string
  recipient: string
  reference: string
  onSent: () => void
}) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<DemoPayKind | null>(null)
  const [sent, setSent] = useState<DemoPayKind | null>(null)
  const [error, setError] = useState<string | null>(null)
  const overCap = Number(amount) > JUDGE_MAX_TOKENS
  // Read when the sheet opens; the proxy caches the payer's balances for 30 s.
  const info = useQuery({ enabled: open, queryFn: demoApi.info, queryKey: ['demo-info'], staleTime: 30_000 })
  const payerLow = info.data?.balance?.low === true

  async function pay(kind: DemoPayKind) {
    setBusy(kind)
    setError(null)
    try {
      await demoApi.pay({ amount, kind, recipient, reference })
      setSent(kind)
      setOpen(false)
      onSent()
    } catch (reason) {
      setError(t(judgeErrorKey(reason)))
    } finally {
      setBusy(null)
    }
  }

  const disabled = overCap || busy !== null || sent !== null
  return (
    <>
      <SecondaryButton
        disabled={sent !== null}
        label={sent ? t('judge.sent') : t('judge.openSheet')}
        onDeep
        onPress={() => setOpen(true)}
        testID="judge-open"
      />
      <Sheet
        closeLabel={t('judge.close')}
        onClose={() => setOpen(false)}
        testID="judge-panel"
        title={t('judge.panelTitle')}
        visible={open}
      >
        <Body>{t('judge.panelBody')}</Body>
        {overCap ? <Banner tone="warning">{t('judge.overCap', { max: JUDGE_MAX_TOKENS })}</Banner> : null}
        {payerLow ? (
          <Banner testID="judge-payer-low" tone="warning">
            {t('judge.payerLow')}
          </Banner>
        ) : null}
        <PrimaryButton
          busy={busy === 'real'}
          disabled={disabled}
          label={t('judge.honest')}
          onPress={() => void pay('real')}
          testID="judge-honest"
        />
        <SecondaryButton
          busy={busy === 'fake'}
          disabled={disabled}
          label={t('judge.scammer')}
          onPress={() => void pay('fake')}
          testID="judge-scammer"
        />
        <SecondaryButton
          busy={busy === 'short'}
          disabled={disabled}
          label={t('judge.short')}
          onPress={() => void pay('short')}
          testID="judge-short"
        />
        <Muted>{t('judge.worthless')}</Muted>
        {error ? (
          <Banner testID="judge-error" tone="danger">
            {error}
          </Banner>
        ) : null}
      </Sheet>
    </>
  )
}

const useStyles = makeStyles((c) => ({
  amount: { ...type.amountXl, color: c.onDeep, textAlign: 'center' },
  amountBlock: { alignItems: 'center', gap: space.xs },
  deep: { backgroundColor: c.deep, flex: 1 },
  deepContent: { alignItems: 'stretch' },
  heading: { ...type.bodyStrong, color: c.ink },
  meta: { gap: space.xs },
  metaText: { ...type.caption, color: c.onDeepMuted },
  paper: { backgroundColor: c.paper, flex: 1 },
  qrBand: { marginHorizontal: -space.lg, overflow: 'hidden', paddingVertical: space.lg },
  qrTile: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: c.qrTile,
    borderRadius: radius.qr,
    padding: space.xl,
  },
  reference: { ...type.caption, color: c.onDeepMuted, fontFamily: fonts.mono },
  showHint: { ...type.bodyStrong, color: c.onDeep, textAlign: 'center' },
  standsIn: { ...type.caption, color: c.onDeepMuted, textAlign: 'center' },
  stepDot: { backgroundColor: c.onDeepMuted, borderRadius: radius.pill, height: 8, opacity: 0.4, width: 8 },
  stepDotOn: { backgroundColor: c.onDeep, opacity: 1 },
  stepItem: { alignItems: 'center', flex: 1, gap: space.xs },
  stepLabel: { ...type.caption, color: c.onDeepMuted, textAlign: 'center' },
  stepLabelLine: { flex: 1, textAlign: 'left' },
  stepLabelOn: { color: c.onDeep, fontFamily: fonts.semibold },
  stepLine: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
  stepList: { gap: space.xs },
  stepHead: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  stepNow: { ...type.title, color: c.onDeep, flex: 1 },
  stepRow: { flexDirection: 'row', gap: space.xs },
  steps: { gap: space.md },
  tokenName: { ...type.bodyStrong, color: c.onDeepMuted, textAlign: 'center' },
}))
