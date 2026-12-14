import { useQuery } from '@tanstack/react-query'
import { PropsWithChildren, useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { SafeSeekerConnectButton } from '@/components/safe-seeker-connect-button'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Banner, Card, Label, Muted, PrimaryButton, SecondaryButton } from '@/components/ui'
import { colors, font, radius, space } from '@/constants/theme'
import { judgeErrorKey } from '@/features/judge/judge-errors'
import { useJudge } from '@/features/judge/judge-provider'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { explorerTxUrl } from '@/utils/devnet'
import { formatError } from '@/utils/format-error'
import type { AppLocale } from '@/utils/format'
import { proxyApi } from '@/utils/proxy-client'
import { ACTIVE_CLUSTER, coinIdFor, type RealToken, type WitnessAsset } from './cluster-config'
import { readMintIdentity, type WatchResult } from './witness-chain'
import { formatBaseUnits } from './witness-core'

export function Mono({ children, testID }: PropsWithChildren<{ testID?: string }>) {
  return (
    <Text selectable style={styles.mono} testID={testID}>
      {children}
    </Text>
  )
}

export function ExternalLink({ label, url, testID }: { label: string; url: string; testID?: string }) {
  return (
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(url)} style={styles.link} testID={testID}>
      {label}
    </Text>
  )
}

export function shortAddress(value: string) {
  return value.length > 12 ? `${value.slice(0, 4)}…${value.slice(-4)}` : value
}

// Hermes ignores Intl's compact notation, so billions and millions are abbreviated by hand.
export function compactUsd(value: number | null, locale: AppLocale) {
  if (value === null) return '—'
  const tag = locale === 'es' ? 'es-AR' : 'en-US'
  const units: [number, string][] = locale === 'es' ? [[1e9, ' mil M'], [1e6, ' M']] : [[1e9, 'B'], [1e6, 'M']]
  for (const [size, suffix] of units) {
    if (value >= size) {
      const scaled = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }).format(value / size)
      return `${locale === 'es' ? 'US$ ' : '$'}${scaled}${suffix}`
    }
  }
  return new Intl.NumberFormat(tag, { currency: 'USD', maximumFractionDigits: value < 10 ? 4 : 2, style: 'currency' }).format(value)
}

function count(value: number | null, locale: AppLocale) {
  return value === null ? '—' : new Intl.NumberFormat(locale === 'es' ? 'es-AR' : 'en-US').format(value)
}

/** Small banner shown while judge mode is on: devnet, worthless test tokens, and the auto-fund status. */
export function JudgeBanner() {
  const { t, judgeMode } = usePreferences()
  const { fund, retryFund } = useJudge()
  if (!judgeMode) return null
  const status =
    fund.kind === 'checking' || fund.kind === 'funding'
      ? t('judge.funding')
      : fund.kind === 'funded'
        ? t('judge.funded')
        : fund.kind === 'failed'
          ? `${t('judge.fundFailed')} ${t(judgeErrorKey(fund.code))}`
          : null
  return (
    <View style={styles.judge} testID="judge-banner">
      <Text style={styles.judgeText}>{t('judge.banner')}</Text>
      {status ? <Text style={styles.judgeStatus}>{status}</Text> : null}
      {fund.kind === 'failed' && fund.code !== 'already_funded' ? (
        <Text accessibilityRole="button" onPress={retryFund} style={styles.judgeRetry}>
          {t('judge.retry')}
        </Text>
      ) : null}
    </View>
  )
}

export function DevnetNote() {
  const { t } = usePreferences()
  if (!ACTIVE_CLUSTER.isTest) return null
  return <Muted testID="devnet-note">{t('witness.devnetNote')}</Muted>
}

/** Connect through Seeker Connect (Mobile Wallet Adapter fallback, so Fake Wallet works on an emulator). */
export function ConnectWalletCard() {
  const { t } = usePreferences()
  const wallet = useSeekerWallet()
  const [error, setError] = useState<string | null>(null)
  return (
    <Card testID="connect-card">
      <Text style={styles.heading}>{t('witness.connectTitle')}</Text>
      <Text style={styles.body}>{t('witness.connectBody')}</Text>
      <SafeSeekerConnectButton
        onPress={() => {
          setError(null)
          wallet.connect().catch((reason: unknown) => {
            if ((reason as { code?: string }).code !== 'cancelled') setError(formatError(reason))
          })
        }}
        style={{ height: 56 }}
        testID="witness-connect"
      />
      {error ? <Banner tone="danger">{error}</Banner> : null}
    </Card>
  )
}

type Found = Extract<WatchResult, { status: 'found' }>

/** The verdict screen for a payment: real dollars, fake token, short amount, failed or nothing received. */
export function WitnessResultView({
  result,
  token,
  asset,
  requestedAmount,
  onNew,
  onReceipt,
}: {
  result: Found
  token: RealToken
  asset: WitnessAsset
  requestedAmount: string | null
  onNew?: () => void
  onReceipt?: () => void
}) {
  const { t } = usePreferences()
  const { verdict } = result
  const confirmed = result.confirmation === 'confirmed' || result.confirmation === 'finalized'
  const explorer = <ExternalLink label={t('witness.explorer')} testID="result-explorer" url={explorerTxUrl(result.signature)} />

  let body: React.ReactNode
  if (verdict.kind === 'real') {
    body = (
      <>
        <VerdictPill color={colors.fair} label={t('witness.realTitle')} testID="verdict-real" />
        <Text style={styles.big}>
          {formatBaseUnits(verdict.received, token.decimals)} {token.symbol}
        </Text>
        <Text style={styles.body}>{t('witness.realBody', { mint: shortAddress(token.mint), name: token.name })}</Text>
        {verdict.extra > 0n ? <Muted>{t('witness.realExtra', { extra: formatBaseUnits(verdict.extra, token.decimals) })}</Muted> : null}
      </>
    )
  } else if (verdict.kind === 'short') {
    body = (
      <>
        <VerdictPill color={colors.expensive} label={t('witness.shortTitle')} testID="verdict-short" />
        <View style={styles.compare}>
          <Stat label={t('witness.expected')} value={`${requestedAmount ?? '—'} ${token.symbol}`} />
          <Stat label={t('witness.received')} value={`${formatBaseUnits(verdict.received, token.decimals)} ${token.symbol}`} />
        </View>
        <Text style={[styles.bodyStrong, { color: colors.expensive }]}>
          {t('witness.shortMissing', { missing: formatBaseUnits(verdict.missing, token.decimals), symbol: token.symbol })}
        </Text>
        <Text style={styles.body}>{t('witness.shortBody')}</Text>
      </>
    )
  } else if (verdict.kind === 'fake-token') {
    const first = verdict.received[0]!
    body = (
      <>
        <VerdictPill color={colors.danger} label={t('witness.fakeTitle')} testID="verdict-fake" />
        <Text style={styles.body}>
          {t('witness.fakeBody', { amount: formatBaseUnits(first.amount, first.decimals), asset })}
        </Text>
        <ImpostorReport asset={asset} mint={first.mint} />
      </>
    )
  } else if (verdict.kind === 'failed') {
    body = (
      <>
        <VerdictPill color={colors.danger} label={t('witness.failedTitle')} testID="verdict-failed" />
        <Text style={styles.body}>{t('witness.failedBody')}</Text>
      </>
    )
  } else {
    body = (
      <>
        <VerdictPill color={colors.neutral} label={t('witness.nothingTitle')} testID="verdict-nothing" />
        <Text style={styles.body}>{t('witness.nothingBody')}</Text>
      </>
    )
  }

  return (
    <View style={styles.stack}>
      <Card testID="witness-result">
        {body}
        <Muted>{confirmed ? t('witness.confirmed', { status: result.confirmation ?? '' }) : t('witness.confirming')}</Muted>
        {explorer}
        <DevnetNote />
      </Card>
      {verdict.kind === 'real' && confirmed && onReceipt ? (
        <PrimaryButton label={t('witness.makeReceipt')} onPress={onReceipt} testID="make-receipt" tone="fair" />
      ) : null}
      {onNew ? <SecondaryButton label={t('witness.newRequest')} onPress={onNew} testID="new-request" /> : null}
    </View>
  )
}

function VerdictPill({ label, color, testID }: { label: string; color: string; testID: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: color }]} testID={testID}>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Label>{label}</Label>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'danger' | 'fair' }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, tone ? { color: tone === 'danger' ? colors.danger : colors.fair } : null]}>{value}</Text>
    </View>
  )
}

/**
 * The impostor report: what the received token calls itself versus CoinGecko's verified data for the
 * token the user expected. "Not tracked by CoinGecko" is a red flag; a real mainnet lookalike is shown
 * as a clearly labeled sample.
 */
export function ImpostorReport({ mint, asset }: { mint: string; asset: WitnessAsset }) {
  const { t, locale } = usePreferences()
  const { client } = useSeekerWallet()
  const identity = useQuery({ queryFn: () => readMintIdentity(client.rpc, mint), queryKey: ['mint-identity', mint], staleTime: Infinity })
  const report = useQuery({
    queryFn: () => proxyApi.tokenReport(coinIdFor(asset), mint),
    queryKey: ['token-report', asset, mint],
    retry: 1,
    staleTime: 10 * 60_000,
  })
  const expected = report.data?.data.expected
  const received = report.data?.data.received
  const sample = report.data?.data.sample
  const name = identity.data?.name ?? (received?.tracked ? received.name : null)
  const symbol = identity.data?.symbol ?? (received?.tracked ? received.symbol : null)

  return (
    <View style={styles.report} testID="impostor-report">
      <Text style={styles.heading}>{t('impostor.title')}</Text>
      <Text style={[styles.bodyStrong, { color: colors.danger }]} testID="impostor-why">
        {name || symbol
          ? t('impostor.whyNamed', { expected: expected?.symbol ?? asset, name: name ?? '?', symbol: symbol ?? '?' })
          : t('impostor.whyUnnamed', { expected: expected?.symbol ?? asset })}
      </Text>

      <Card style={styles.flagCard}>
        <Label>{t('impostor.received')}</Label>
        <Row label={t('impostor.onchainName')} value={name || symbol ? `${name ?? '?'} (${symbol ?? '?'})` : '—'} />
        <Row label={t('impostor.program')} value={identity.data?.program === 'token-2022' ? 'Token-2022' : identity.data?.program === 'token' ? 'SPL Token' : '—'} />
        <Label>{t('impostor.mint')}</Label>
        <Mono testID="impostor-received-mint">{mint}</Mono>
        {received && !received.tracked ? (
          <Banner testID="impostor-not-tracked" tone="danger">
            {t('impostor.notTracked')}
          </Banner>
        ) : received && received.tracked ? (
          <>
            <Row label={t('impostor.verified')} tone={received.verified ? 'fair' : 'danger'} value={received.verified ? t('impostor.yes') : t('impostor.no')} />
            <Row label={t('impostor.holders')} value={count(received.holders, locale)} />
          </>
        ) : null}
      </Card>

      {expected ? (
        <Card testID="impostor-expected">
          <Label>{t('impostor.expectedTitle', { symbol: expected.symbol })}</Label>
          <Row label={t('impostor.name')} value={`${expected.name} (${expected.symbol})`} />
          <Row label={t('impostor.verified')} tone={expected.verified ? 'fair' : undefined} value={expected.verified ? t('impostor.verifiedYes') : '—'} />
          <Row label={t('impostor.price')} value={compactUsd(expected.priceUsd, locale)} />
          <Row label={t('impostor.marketCap')} value={compactUsd(expected.marketCapUsd, locale)} />
          <Row label={t('impostor.volume')} value={compactUsd(expected.volume24hUsd, locale)} />
          <Row label={t('impostor.holders')} value={count(expected.holders, locale)} />
          <Label>{t('impostor.realMint')}</Label>
          <Mono testID="impostor-real-mint">{expected.mainnetMint}</Mono>
          {ACTIVE_CLUSTER.isTest ? <Muted>{t('impostor.devnetReal', { mint: ACTIVE_CLUSTER.real[asset].mint })}</Muted> : null}
        </Card>
      ) : report.isError ? (
        <Banner tone="warning">{t('impostor.reportError')}</Banner>
      ) : (
        <Muted>{t('impostor.loading')}</Muted>
      )}

      {sample ? (
        <Card style={styles.sampleCard} testID="impostor-sample">
          <Label>{t('impostor.sampleLabel')}</Label>
          <Text style={styles.body}>{t('impostor.sampleBody')}</Text>
          <Row label={t('impostor.name')} value={`${sample.name} (${sample.symbol})`} />
          <Row label={t('impostor.price')} value={compactUsd(sample.priceUsd, locale)} />
          <Row label={t('impostor.verified')} tone="danger" value={sample.verified ? t('impostor.yes') : t('impostor.no')} />
          <Row label={t('impostor.coingeckoListed')} tone="danger" value={sample.coingeckoCoinId ? t('impostor.yes') : t('impostor.no')} />
          <Row label={t('impostor.holders')} value={count(sample.holders, locale)} />
          {sample.top10Percent !== null ? <Row label={t('impostor.top10')} tone="danger" value={`${sample.top10Percent.toFixed(0)}%`} /> : null}
          {sample.firstPoolCreatedAt ? <Row label={t('impostor.firstPool')} value={sample.firstPoolCreatedAt.slice(0, 10)} /> : null}
          <Mono>{sample.mint}</Mono>
        </Card>
      ) : null}
      <CoinGeckoAttribution />
    </View>
  )
}

const styles = StyleSheet.create({
  big: { ...font.hero, color: colors.text },
  body: { ...font.body, color: colors.text },
  bodyStrong: { ...font.bodyStrong, color: colors.text },
  compare: { flexDirection: 'row', gap: space.md },
  flagCard: { borderColor: colors.danger, borderWidth: 2 },
  heading: { ...font.heading, color: colors.text },
  judge: {
    backgroundColor: colors.neutralSoft,
    borderRadius: radius.sm,
    gap: 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  judgeRetry: { ...font.small, color: colors.link, fontWeight: '700', paddingVertical: space.xs },
  judgeStatus: { ...font.small, color: colors.textMuted },
  judgeText: { ...font.small, color: colors.neutral, fontWeight: '700' },
  link: { ...font.bodyStrong, color: colors.link, paddingVertical: space.xs },
  mono: { color: colors.text, fontFamily: 'monospace', fontSize: 13 },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm },
  pillText: { ...font.heading, color: colors.onPrimary, fontSize: 22 },
  report: { gap: space.md, marginTop: space.sm },
  row: { flexDirection: 'row', gap: space.md, justifyContent: 'space-between' },
  rowLabel: { ...font.small, color: colors.textMuted, flexShrink: 1 },
  rowValue: { ...font.bodyStrong, color: colors.text, flexShrink: 1, textAlign: 'right' },
  sampleCard: { backgroundColor: colors.neutralSoft },
  stack: { gap: space.md },
  stat: { flex: 1, gap: 2 },
  statValue: { ...font.heading, color: colors.text },
})
