import { getBase58Decoder } from '@solana/kit'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, useWindowDimensions } from 'react-native'
import { QrCode } from '@/components/qr-code'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Banner, Card, Muted, PrimaryButton, SecondaryButton } from '@/components/ui'
import { colors, font, radius, space } from '@/constants/theme'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { demoApi, ProxyError, type DemoPayKind } from '@/utils/proxy-client'
import { ACTIVE_CLUSTER, type WitnessAsset } from './cluster-config'
import { savePayment } from './payment-session'
import { useWitnessWatch } from './use-witness-watch'
import { encodeTransferRequestUrl, formatBaseUnits, REQUEST_TTL_MS, toBaseUnits } from './witness-core'
import { ConnectWalletCard, DevnetNote, JudgeBanner, Mono, shortAddress, WitnessResultView } from './witness-ui'
import { JUDGE_MAX_TOKENS, normalizeAmount } from './witness-tab-screen'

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
  const { t, judgeMode } = usePreferences()
  const { account } = useSeekerWallet()
  const { width } = useWindowDimensions()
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

  if (!account) {
    return (
      <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
        <ConnectWalletCard />
      </ScrollView>
    )
  }
  if (!amount || !expected || !url) {
    return (
      <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
        <Banner tone="danger">{t('witness.amountInvalid')}</Banner>
        <SecondaryButton label={t('witness.back')} onPress={() => router.back()} />
      </ScrollView>
    )
  }

  if (state.phase === 'found') {
    return (
      <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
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

  const qrSize = Math.min(width - space.lg * 2 - space.lg * 2, 360)
  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <JudgeBanner />
      <Card style={styles.qrCard} testID="witness-qr-card">
        <Text style={styles.amount} testID="qr-amount">
          {amount} {token.symbol}
        </Text>
        <Text style={styles.tokenName}>{token.name}</Text>
        <QrCode size={qrSize} testID="witness-qr" value={url} />
        <Text style={styles.scanHint}>{t('witness.scanHint', { wallet: shortAddress(expected.recipient) })}</Text>
        <DevnetNote />
      </Card>

      {state.phase === 'expired' ? (
        <Card testID="witness-expired">
          <Text style={styles.heading}>{t('witness.expiredTitle')}</Text>
          <Text style={styles.body}>{t('witness.expiredBody')}</Text>
          <SecondaryButton label={t('witness.checkAgain')} onPress={checkAgain} testID="check-again" />
          <PrimaryButton label={t('witness.newRequest')} onPress={startOver} testID="new-request" />
        </Card>
      ) : (
        <WaitingCard attempts={state.attempts} createdAt={createdAt} lastError={state.lastError} />
      )}

      {judgeMode && state.phase !== 'expired' ? (
        <JudgePayPanel amount={amount} onSent={nudge} recipient={expected.recipient} reference={reference} />
      ) : null}

      <Card>
        <Muted>{t('witness.referenceLabel')}</Muted>
        <Mono testID="witness-reference">{reference}</Mono>
      </Card>
    </ScrollView>
  )
}

function WaitingCard({ createdAt, attempts, lastError }: { createdAt: number; attempts: number; lastError: boolean }) {
  const { t } = usePreferences()
  const now = useNow(1000)
  const left = Math.max(0, REQUEST_TTL_MS - (now - createdAt))
  const minutes = Math.floor(left / 60_000)
  const seconds = Math.floor((left % 60_000) / 1000)
  return (
    <Card testID="witness-waiting">
      <Text style={styles.heading}>{t('witness.waitingTitle')}</Text>
      <Text style={styles.body}>{t('witness.waitingBody')}</Text>
      <Muted>
        {t('witness.expiresIn', { time: `${minutes}:${String(seconds).padStart(2, '0')}` })} ·{' '}
        {t('witness.checks', { count: attempts })}
      </Muted>
      {lastError ? <Muted>{t('witness.rpcRetry')}</Muted> : null}
    </Card>
  )
}

function judgeErrorKey(error: unknown) {
  if (!(error instanceof ProxyError)) return 'judge.errorNetwork' as const
  switch (error.code) {
    case 'payer_empty':
      return 'judge.errorPayerEmpty' as const
    case 'rate_limited':
      return 'judge.errorRateLimited' as const
    case 'reference_used':
      return 'judge.errorReferenceUsed' as const
    case 'demo_disabled':
    case 'impostor_missing':
      return 'judge.errorDisabled' as const
    default:
      return 'judge.errorGeneric' as const
  }
}

/** Judge mode: the proxy's demo payer pays this request as an honest buyer, a scammer, or short. */
function JudgePayPanel({ amount, recipient, reference, onSent }: { amount: string; recipient: string; reference: string; onSent: () => void }) {
  const { t } = usePreferences()
  const [busy, setBusy] = useState<DemoPayKind | null>(null)
  const [sent, setSent] = useState<DemoPayKind | null>(null)
  const [error, setError] = useState<string | null>(null)
  const overCap = Number(amount) > JUDGE_MAX_TOKENS

  async function pay(kind: DemoPayKind) {
    setBusy(kind)
    setError(null)
    try {
      await demoApi.pay({ amount, kind, recipient, reference })
      setSent(kind)
      onSent()
    } catch (reason) {
      setError(t(judgeErrorKey(reason)))
    } finally {
      setBusy(null)
    }
  }

  const disabled = overCap || busy !== null || sent !== null
  return (
    <Card style={styles.judgeCard} testID="judge-panel">
      <Text style={styles.heading}>{t('judge.panelTitle')}</Text>
      <Text style={styles.body}>{t('judge.panelBody')}</Text>
      {overCap ? <Banner tone="warning">{t('judge.overCap', { max: JUDGE_MAX_TOKENS })}</Banner> : null}
      <PrimaryButton busy={busy === 'real'} disabled={disabled} label={t('judge.honest')} onPress={() => void pay('real')} testID="judge-honest" tone="fair" />
      <PrimaryButton busy={busy === 'fake'} disabled={disabled} label={t('judge.scammer')} onPress={() => void pay('fake')} testID="judge-scammer" tone="danger" />
      <PrimaryButton busy={busy === 'short'} disabled={disabled} label={t('judge.short')} onPress={() => void pay('short')} testID="judge-short" tone="expensive" />
      {sent ? <Muted testID="judge-sent">{t('judge.sent')}</Muted> : null}
      {error ? <Banner testID="judge-error" tone="danger">{error}</Banner> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  amount: { ...font.hero, color: colors.text, textAlign: 'center' },
  body: { ...font.body, color: colors.text },
  content: { gap: space.lg, padding: space.lg, paddingBottom: space.xxl },
  heading: { ...font.heading, color: colors.text },
  judgeCard: { borderColor: colors.primary, borderWidth: 2 },
  qrCard: { alignItems: 'center', borderRadius: radius.lg, gap: space.md },
  scanHint: { ...font.body, color: colors.text, textAlign: 'center' },
  screen: { backgroundColor: colors.bg, flex: 1 },
  tokenName: { ...font.heading, color: colors.textMuted, textAlign: 'center' },
})
