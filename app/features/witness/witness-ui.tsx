import { useQuery } from '@tanstack/react-query'
import { PropsWithChildren, useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { Address, AddressCompare } from '@/components/address'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { SafeSeekerConnectButton } from '@/components/safe-seeker-connect-button'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { StatusLine, VerdictBlock } from '@/components/status'
import { Banner, Body, Card, Label, Muted, Pill, PrimaryButton, SecondaryButton, TextLink } from '@/components/ui'
import { makeStyles, space, type, useTheme } from '@/constants/theme'
import { judgeErrorKey } from '@/features/judge/judge-errors'
import { useJudge } from '@/features/judge/judge-provider'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { explorerTxUrl } from '@/utils/devnet'
import { formatDecimalString, type AppLocale } from '@/utils/format'
import { formatError } from '@/utils/format-error'
import { proxyApi } from '@/utils/proxy-client'
import { ACTIVE_CLUSTER, coinIdFor, type RealToken, type WitnessAsset } from './cluster-config'
import { SGT_SIGNAL_ENABLED, sgtSignalKey } from './sgt-signal'
import { readMintIdentity, type WatchResult } from './witness-chain'
import { formatBaseUnits } from './witness-core'

/** Hashes and signatures in mono (not grouped: they are not compared by eye like mints). */
export function Mono({ children, testID }: PropsWithChildren<{ testID?: string }>) {
  const styles = useStyles()
  return (
    <Text selectable style={styles.mono} testID={testID}>
      {children}
    </Text>
  )
}

export function ExternalLink({ label, url, testID, onDeep }: { label: string; url: string; testID?: string; onDeep?: boolean }) {
  return <TextLink label={label} onDeep={onDeep} onPress={() => void Linking.openURL(url)} testID={testID} />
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

/** Base units as a locale-formatted decimal ("0,8" in Spanish, "0.8" in English). */
export function tokenAmount(value: bigint, decimals: number, locale: AppLocale) {
  return formatDecimalString(formatBaseUnits(value, decimals), locale)
}

/** Judge mode: a brand-tint pill, plus the auto-fund status under it. */
export function JudgeBanner({ onDeep = false }: { onDeep?: boolean }) {
  const styles = useStyles()
  const { c } = useTheme()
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
      <Pill label={t('judge.pill')} testID="judge-pill" />
      <Text style={[styles.caption, onDeep && { color: c.onDeepMuted }]}>
        {t('judge.worthless')}
        {status ? ` ${status}` : ''}
      </Text>
      {fund.kind === 'failed' && fund.code !== 'already_funded' ? <TextLink label={t('judge.retry')} onDeep={onDeep} onPress={retryFund} /> : null}
    </View>
  )
}

export function DevnetNote({ onDeep = false }: { onDeep?: boolean }) {
  const { c } = useTheme()
  const { t } = usePreferences()
  if (!ACTIVE_CLUSTER.isTest) return null
  return (
    <Muted style={onDeep ? { color: c.onDeepMuted } : undefined} testID="devnet-note">
      {t('witness.devnetNote')}
    </Muted>
  )
}

/** Connect through Seeker Connect (Mobile Wallet Adapter fallback, so Fake Wallet works on an emulator). */
export function ConnectWalletCard() {
  const styles = useStyles()
  const { t } = usePreferences()
  const wallet = useSeekerWallet()
  const [error, setError] = useState<string | null>(null)
  return (
    <Card testID="connect-card">
      <Text style={styles.heading}>{t('witness.connectTitle')}</Text>
      <Body>{t('witness.connectBody')}</Body>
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

function useMintIdentity(mint: string | null) {
  const { client } = useSeekerWallet()
  return useQuery({
    enabled: Boolean(mint),
    queryFn: () => readMintIdentity(client.rpc, mint!),
    queryKey: ['mint-identity', mint],
    staleTime: Infinity,
  })
}

/**
 * The payer's Seeker Genesis Token status. Information only: it never changes the verdict, and while
 * loading or when the check fails it shows nothing.
 */
function PayerSgt({ payer }: { payer: string | null }) {
  const { t } = usePreferences()
  const sgt = useQuery({
    enabled: SGT_SIGNAL_ENABLED && payer !== null,
    queryFn: () => proxyApi.sgt(payer!),
    queryKey: ['sgt', payer],
    retry: 1,
    staleTime: 10 * 60_000,
  })
  const key = sgtSignalKey(sgt.isError ? undefined : sgt.data?.data, payer)
  if (!key) return null
  return (
    <>
      <Label>{t('sgt.label')}</Label>
      <Body testID="payer-sgt">{t(key)}</Body>
      <Muted>{t('sgt.note')}</Muted>
    </>
  )
}

/** The verdict for a payment: real dollars, fake token, short amount, failed or nothing received. */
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
  const styles = useStyles()
  const { t, locale } = usePreferences()
  const { verdict } = result
  const confirmed = result.confirmation === 'confirmed' || result.confirmation === 'finalized'
  const fakeMint = verdict.kind === 'fake-token' ? verdict.received[0]!.mint : null
  const identity = useMintIdentity(fakeMint)

  const chainFacts = (
    <>
      <Muted>{confirmed ? t('witness.confirmed', { status: result.confirmation ?? '' }) : t('witness.confirming')}</Muted>
      <ExternalLink label={t('witness.explorer')} testID="result-explorer" url={explorerTxUrl(result.signature)} />
      <DevnetNote />
      <PayerSgt payer={result.sender} />
    </>
  )

  let block: React.ReactNode
  let extra: React.ReactNode = null
  if (verdict.kind === 'real') {
    block = (
      <VerdictBlock
        art="real-dollars"
        sentence={t('witness.realSentence', { amount: tokenAmount(verdict.received, token.decimals, locale), symbol: token.symbol })}
        testID="verdict-real"
        tone="verified"
        why={
          <Card>
            <Body>{t('witness.realBody', { mint: shortAddress(token.mint), name: token.name })}</Body>
            <Address value={token.mint} />
            {verdict.extra > 0n ? <Muted>{t('witness.realExtra', { extra: tokenAmount(verdict.extra, token.decimals, locale) })}</Muted> : null}
            {chainFacts}
          </Card>
        }
        word={t('witness.realTitle')}
      />
    )
  } else if (verdict.kind === 'short') {
    const expected = requestedAmount ? formatDecimalString(requestedAmount, locale) : '—'
    const received = tokenAmount(verdict.received, token.decimals, locale)
    const missing = tokenAmount(verdict.missing, token.decimals, locale)
    block = (
      <VerdictBlock
        art="short-amount"
        sentence={t('witness.shortSentence', { expected, missing, received, symbol: token.symbol })}
        testID="verdict-short"
        tone="caution"
        why={
          <Card>
            <Body>{t('witness.shortBody')}</Body>
            {chainFacts}
          </Card>
        }
        word={t('witness.shortTitle')}
      />
    )
    extra = (
      <Card testID="short-compare">
        <View style={styles.compare}>
          <Stat label={t('witness.expected')} value={`${expected} ${token.symbol}`} />
          <Stat label={t('witness.received')} value={`${received} ${token.symbol}`} />
        </View>
      </Card>
    )
  } else if (verdict.kind === 'fake-token') {
    const name = identity.data?.name ?? null
    block = (
      <VerdictBlock
        art="fake-token"
        feedbackKey={`fake:${result.signature}`}
        sentence={name ? t('witness.fakeSentence', { asset, name }) : t('witness.fakeSentenceUnnamed', { asset })}
        testID="verdict-fake"
        tone="danger"
        why={
          <>
            <ImpostorReport asset={asset} identity={identity.data ?? null} mint={fakeMint!} />
            <Card>{chainFacts}</Card>
          </>
        }
        word={t('witness.fakeTitle')}
      />
    )
  } else if (verdict.kind === 'failed') {
    block = <VerdictBlock sentence={t('witness.failedBody')} testID="verdict-failed" tone="caution" why={<Card>{chainFacts}</Card>} word={t('witness.failedTitle')} />
  } else {
    block = <VerdictBlock sentence={t('witness.nothingBody')} testID="verdict-nothing" tone="caution" why={<Card>{chainFacts}</Card>} word={t('witness.nothingTitle')} />
  }

  return (
    <View style={styles.stack} testID="witness-result">
      {block}
      {extra}
      {verdict.kind === 'real' && confirmed && onReceipt ? <PrimaryButton label={t('witness.makeReceipt')} onPress={onReceipt} testID="make-receipt" /> : null}
      {onNew ? <SecondaryButton label={t('witness.newRequest')} onPress={onNew} testID="new-request" /> : null}
    </View>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const styles = useStyles()
  return (
    <View style={styles.stat}>
      <Label>{label}</Label>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'danger' | 'verified' }) {
  const styles = useStyles()
  const { c } = useTheme()
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, tone ? { color: tone === 'danger' ? c.danger : c.verified } : null]}>{value}</Text>
    </View>
  )
}

/**
 * The impostor report: the expected mint stacked over the received one (differing groups in danger),
 * CoinGecko's verified data for the expected token, and a real mainnet lookalike as a labeled sample.
 */
export function ImpostorReport({
  mint,
  asset,
  identity,
}: {
  mint: string
  asset: WitnessAsset
  identity: { name: string | null; symbol: string | null; program: string | null } | null
}) {
  const styles = useStyles()
  const { t, locale } = usePreferences()
  const report = useQuery({
    queryFn: () => proxyApi.tokenReport(coinIdFor(asset), mint),
    queryKey: ['token-report', asset, mint],
    retry: 1,
    staleTime: 10 * 60_000,
  })
  const expected = report.data?.data.expected
  const received = report.data?.data.received
  const sample = report.data?.data.sample
  const name = identity?.name ?? (received?.tracked ? received.name : null)
  const symbol = identity?.symbol ?? (received?.tracked ? received.symbol : null)
  const receivedNote = received && !received.tracked ? t('impostor.notTrackedNote') : ''

  return (
    <View style={styles.report} testID="impostor-report">
      <Card>
        <Text style={styles.heading}>{t('impostor.compareTitle')}</Text>
        <Body testID="impostor-why">
          {name || symbol
            ? t('impostor.whyNamed', { expected: expected?.symbol ?? asset, name: name ?? '?', symbol: symbol ?? '?' })
            : t('impostor.whyUnnamed', { expected: expected?.symbol ?? asset })}
        </Body>
        {expected ? (
          <AddressCompare
            expected={expected.mainnetMint}
            expectedLabel={`${t('impostor.expectedLabel')} · ${expected.symbol}`}
            expectedNote={expected.verified ? t('impostor.verifiedNote') : ''}
            received={mint}
            receivedLabel={`${t('impostor.receivedLabel')} · ${symbol ?? '?'}`}
            receivedNote={receivedNote}
          />
        ) : report.isError ? (
          <Banner tone="warning">{t('impostor.reportError')}</Banner>
        ) : (
          <Muted>{t('impostor.loading')}</Muted>
        )}
        {ACTIVE_CLUSTER.isTest ? <Muted>{t('impostor.devnetReal', { mint: shortAddress(ACTIVE_CLUSTER.real[asset].mint) })}</Muted> : null}
        {received && !received.tracked ? (
          <StatusLine testID="impostor-not-tracked" tone="danger">
            {t('impostor.notTracked')}
          </StatusLine>
        ) : null}
      </Card>

      <Card testID="impostor-received">
        <Label>{t('impostor.received')}</Label>
        <Row label={t('impostor.onchainName')} value={name || symbol ? `${name ?? '?'} (${symbol ?? '?'})` : '—'} />
        <Row label={t('impostor.program')} value={identity?.program === 'token-2022' ? 'Token-2022' : identity?.program === 'token' ? 'SPL Token' : '—'} />
        {received?.tracked ? <Row label={t('impostor.holders')} value={count(received.holders, locale)} /> : null}
      </Card>

      {expected ? (
        <Card testID="impostor-expected">
          <Label>{t('impostor.expectedTitle', { symbol: expected.symbol })}</Label>
          <Row label={t('impostor.name')} value={`${expected.name} (${expected.symbol})`} />
          <Row label={t('impostor.verified')} tone={expected.verified ? 'verified' : undefined} value={expected.verified ? t('impostor.verifiedYes') : '—'} />
          <Row label={t('impostor.price')} value={compactUsd(expected.priceUsd, locale)} />
          <Row label={t('impostor.marketCap')} value={compactUsd(expected.marketCapUsd, locale)} />
          <Row label={t('impostor.volume')} value={compactUsd(expected.volume24hUsd, locale)} />
          <Row label={t('impostor.holders')} value={count(expected.holders, locale)} />
          <CoinGeckoAttribution />
        </Card>
      ) : null}

      {sample ? (
        <Card testID="impostor-sample">
          <Label>{t('impostor.sampleLabel')}</Label>
          <Body>{t('impostor.sampleBody')}</Body>
          <Row label={t('impostor.name')} value={`${sample.name} (${sample.symbol})`} />
          <Row label={t('impostor.price')} value={compactUsd(sample.priceUsd, locale)} />
          <Row label={t('impostor.verified')} tone="danger" value={sample.verified ? t('impostor.yes') : t('impostor.no')} />
          <Row label={t('impostor.coingeckoListed')} tone="danger" value={sample.coingeckoCoinId ? t('impostor.yes') : t('impostor.no')} />
          <Row label={t('impostor.holders')} value={count(sample.holders, locale)} />
          {sample.top10Percent !== null ? <Row label={t('impostor.top10')} tone="danger" value={`${sample.top10Percent.toFixed(0)}%`} /> : null}
          {sample.firstPoolCreatedAt ? <Row label={t('impostor.firstPool')} value={sample.firstPoolCreatedAt.slice(0, 10)} /> : null}
          <Address value={sample.mint} />
          <CoinGeckoAttribution />
        </Card>
      ) : null}
    </View>
  )
}

const useStyles = makeStyles((c) => ({
  caption: { ...type.caption, color: c.inkMuted },
  compare: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  heading: { ...type.bodyStrong, color: c.ink },
  judge: { gap: space.xs },
  mono: { ...type.address, color: c.ink },
  report: { gap: space.md },
  row: { alignItems: 'baseline', flexDirection: 'row', gap: space.md, justifyContent: 'space-between' },
  rowLabel: { ...type.label, color: c.inkMuted, flexShrink: 1 },
  rowValue: { ...type.bodyStrong, ...type.numeric, color: c.ink, flexShrink: 1, textAlign: 'right' },
  stack: { gap: space.xl },
  stat: { flexGrow: 1, gap: space.xs, minWidth: 140 },
  statValue: { ...type.amount, color: c.ink },
}))
