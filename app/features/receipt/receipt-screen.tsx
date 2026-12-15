import { getAddMemoInstruction } from '@solana-program/memo'
import { address, getBase58Decoder, getBase58Encoder, type Signature } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { ScrollView, Share, Text, View } from 'react-native'
import { Address } from '@/components/address'
import { Illustration } from '@/components/illustrations'
import { RibbonPattern } from '@/components/ribbon-pattern'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { StatusLine } from '@/components/status'
import { Banner, Body, Card, Label, Muted, PrimaryButton, screenContent, SecondaryButton, Title } from '@/components/ui'
import { makeStyles, space, type } from '@/constants/theme'
import { recordReceipt } from '@/features/deals/deals-store'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { getPayment } from '@/features/witness/payment-session'
import { ExternalLink, JudgeBanner, Mono } from '@/features/witness/witness-ui'
import { formatDecimalString } from '@/utils/format'
import { explorerTxUrl, findMemoSignature, isWalletSessionClosed, waitForConfirmation } from '@/utils/devnet'
import { formatError } from '@/utils/format-error'
import { TransactionNotSentError } from '@/utils/fresh-transaction'
import { demoApi } from '@/utils/proxy-client'
import { extractMessageSignature, verifyMessageSignature } from '@/utils/verify-signed-message'
import {
  canonicalJson,
  receiptMemo,
  receiptMessage,
  receiptShareText,
  sha256Hex,
  type DealRecord,
} from './receipt-core'

interface SignatureProof {
  signer: string
  signature: string
  verified: boolean
  label: string
}

export function ReceiptScreen() {
  const { reference } = useLocalSearchParams<{ reference?: string }>()
  const styles = useStyles()
  const router = useRouter()
  const { t, judgeMode, locale } = usePreferences()
  const wallet = useSeekerWallet()
  const payment = getPayment(reference)
  const [userProof, setUserProof] = useState<SignatureProof | null>(null)
  const [counterparty, setCounterparty] = useState<SignatureProof | null>(null)
  const [memo, setMemo] = useState<{ signature: string; confirmed: boolean } | null>(null)
  const [busy, setBusy] = useState<'sign' | 'cosign' | 'anchor' | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** The step whose wallet session dropped: its button turns into "Try again". */
  const [dropped, setDropped] = useState<'sign' | 'anchor' | null>(null)

  const deal = useMemo<DealRecord | null>(() => {
    if (!payment) return null
    const rate = payment.deal.rate !== null && Number.isFinite(payment.deal.rate) ? payment.deal.rate : null
    return {
      amount: payment.amount,
      currency: rate !== null ? payment.deal.fiat : null,
      mint: payment.token.mint,
      rate,
      recipientWallet: payment.recipient,
      senderWallet: payment.sender,
      side: 'buy',
      timestamp: payment.confirmedAt,
      token: payment.token.symbol,
      totals: {
        fiat: rate !== null ? Math.round(Number(payment.amount) * rate * 100) / 100 : null,
        tokens: payment.amount,
      },
      txSignature: payment.signature,
    }
  }, [payment])
  const json = deal ? canonicalJson(deal) : null
  const hash = useQuery({
    enabled: Boolean(json),
    queryFn: () => sha256Hex(json!),
    queryKey: ['receipt-hash', json],
    staleTime: Infinity,
  })

  if (!payment || !deal || !json) {
    return (
      <ScrollView contentContainerStyle={screenContent} style={styles.screen}>
        <Banner tone="warning">{t('receipt.missing')}</Banner>
        <SecondaryButton label={t('witness.back')} onPress={() => router.back()} />
      </ScrollView>
    )
  }
  const hex = hash.data
  const message = hex ? new TextEncoder().encode(receiptMessage(hex)) : null

  async function run(step: 'sign' | 'cosign' | 'anchor', action: () => Promise<void>) {
    setBusy(step)
    setError(null)
    setDropped(null)
    try {
      await action()
    } catch (reason) {
      if ((reason as { code?: string }).code === 'cancelled') return
      if (isWalletSessionClosed(reason) && step === 'sign') {
        setDropped('sign')
        setError(t('receipt.walletDropped'))
        return
      }
      const text = formatError(reason)
      setError(/fetch failed|network|UnknownHost|timed out/i.test(text) ? t('receipt.errorNetwork') : text)
    } finally {
      setBusy(null)
    }
  }

  const signAsUser = () =>
    run('sign', async () => {
      if (!message || !wallet.account) return
      const signed = await wallet.signMessages(message)
      const signature = extractMessageSignature(message, signed)
      const verified = await verifyMessageSignature(wallet.account.address, message, signature)
      setUserProof({
        label: t('receipt.you'),
        signature: getBase58Decoder().decode(signature),
        signer: wallet.account.address,
        verified,
      })
    })

  const cosign = () =>
    run('cosign', async () => {
      if (!message || !hex) return
      const result = await demoApi.cosign(hex)
      if (result.message !== receiptMessage(hex)) throw new Error('The counterparty signed a different message')
      const verified = await verifyMessageSignature(
        address(result.signer),
        message,
        getBase58Encoder().encode(result.signature) as Uint8Array,
      )
      setCounterparty({
        label: t('receipt.demoCounterparty'),
        signature: result.signature,
        signer: result.signer,
        verified,
      })
    })

  const anchor = () =>
    run('anchor', async () => {
      if (!hex || !wallet.account) return
      let signature: string
      try {
        signature = await wallet.sendTransactions([getAddMemoInstruction({ memo: receiptMemo(hex) })])
      } catch (reason) {
        if (reason instanceof TransactionNotSentError) {
          // Testigo already tried twice with a fresh transaction, and none of them can have landed.
          setDropped('anchor')
          setError(t(isWalletSessionClosed(reason) ? 'receipt.anchorDropped' : 'receipt.anchorExpired'))
          return
        }
        const code = (reason as { code?: string } | null)?.code
        if (code === 'wallet-error') {
          // The wallet could not submit it (most often an expired blockhash after a slow approval): nothing landed.
          setDropped('anchor')
          setError(t('receipt.anchorExpired'))
          return
        }
        if (!isWalletSessionClosed(reason)) throw reason
        // The wallet may have sent it before the session dropped: never send a second memo blindly.
        setError(t('receipt.anchorLooking'))
        const landed = await findMemoSignature(wallet.client, wallet.account.address, receiptMemo(hex))
        if (landed) {
          setError(null)
          signature = landed
        } else {
          // Nothing reached the chain, so one automatic retry is safe; after that the button says Try again.
          try {
            setError(null)
            signature = await wallet.sendTransactions([getAddMemoInstruction({ memo: receiptMemo(hex) })])
          } catch (retryReason) {
            if ((retryReason as { code?: string }).code === 'cancelled') return
            setDropped('anchor')
            setError(t(isWalletSessionClosed(retryReason) ? 'receipt.anchorDropped' : 'receipt.anchorExpired'))
            return
          }
        }
      }
      setMemo({ confirmed: false, signature })
      await confirmMemo(signature)
    })

  async function confirmMemo(signature: string) {
    try {
      await waitForConfirmation(wallet.client, signature as Signature)
      setMemo({ confirmed: true, signature })
      if (payment && hex) void recordReceipt(payment.signature, { hash: hex, memoSignature: signature })
    } catch {
      // The memo was sent; only the confirmation check failed. Keep the link and offer a recheck.
      setError(t('receipt.anchorUnconfirmed'))
    }
  }

  const recheckMemo = () =>
    run('anchor', async () => {
      if (memo) await confirmMemo(memo.signature)
    })

  const share = () =>
    Share.share({
      message: receiptShareText({
        counterparty: counterparty
          ? { label: counterparty.label, signature: counterparty.signature, signer: counterparty.signer }
          : null,
        deal,
        explorerUrl: explorerTxUrl,
        hash: hex ?? '',
        memoSignature: memo?.confirmed ? memo.signature : null,
        userSignature: userProof?.signature ?? '',
      }),
      title: t('receipt.title'),
    })

  return (
    <View style={styles.screen}>
      <RibbonPattern />
      <ScrollView contentContainerStyle={screenContent} style={styles.scroll}>
        <JudgeBanner />
        <Illustration name="receipt" size={160} testID="receipt-illustration" />
        <Card testID="receipt-deal">
          <Title>{t('receipt.title')}</Title>
          <Text style={styles.big}>
            {formatDecimalString(deal.amount, locale)} {deal.token}
          </Text>
          {deal.rate !== null && deal.currency ? (
            <Muted style={type.numeric}>{t('receipt.rate', { currency: deal.currency, rate: deal.rate })}</Muted>
          ) : null}
          <Row label={t('receipt.recipient')}>
            <Address short value={deal.recipientWallet} />
          </Row>
          <Row label={t('receipt.sender')}>
            {deal.senderWallet ? <Address short value={deal.senderWallet} /> : <Body>—</Body>}
          </Row>
          <ExternalLink label={t('receipt.payment')} url={explorerTxUrl(deal.txSignature)} />
          <Label>SHA-256</Label>
          <Mono testID="receipt-hash">{hex ?? '…'}</Mono>
          <Muted>{t('receipt.hashHelp')}</Muted>
        </Card>

        <Card testID="receipt-signatures">
          <Text style={styles.heading}>{t('receipt.signaturesTitle')}</Text>
          <Proof missing={t('receipt.youMissing')} proof={userProof} />
          {!userProof ? (
            <PrimaryButton
              busy={busy === 'sign'}
              disabled={!message}
              label={dropped === 'sign' ? t('receipt.retry') : t('receipt.sign')}
              onPress={() => void signAsUser()}
              testID="receipt-sign"
            />
          ) : null}
          {judgeMode ? (
            <>
              <Proof missing={t('receipt.counterpartyMissing')} proof={counterparty} />
              {userProof && !counterparty ? (
                <PrimaryButton
                  busy={busy === 'cosign'}
                  label={t('receipt.cosign')}
                  onPress={() => void cosign()}
                  testID="receipt-cosign"
                />
              ) : null}
            </>
          ) : (
            <Muted>{t('receipt.counterpartyOutside')}</Muted>
          )}
        </Card>

        <Card testID="receipt-anchor">
          <Text style={styles.heading}>{t('receipt.anchorTitle')}</Text>
          <Body>{t('receipt.anchorBody')}</Body>
          {memo ? (
            <>
              {memo.confirmed ? (
                <StatusLine testID="receipt-anchored" tone="verified">
                  {t('receipt.anchored')}
                </StatusLine>
              ) : (
                <Muted testID="receipt-anchored">{t('receipt.anchoring')}</Muted>
              )}
              <ExternalLink
                label={t('receipt.memoLink')}
                testID="receipt-memo-link"
                url={explorerTxUrl(memo.signature)}
              />
              {!memo.confirmed && busy !== 'anchor' ? (
                <SecondaryButton
                  label={t('receipt.recheck')}
                  onPress={() => void recheckMemo()}
                  testID="receipt-recheck"
                />
              ) : null}
            </>
          ) : (
            <PrimaryButton
              busy={busy === 'anchor'}
              disabled={!userProof || !hex}
              label={dropped === 'anchor' ? t('receipt.retry') : t('receipt.anchor')}
              onPress={() => void anchor()}
              testID="receipt-anchor-button"
            />
          )}
        </Card>

        {error ? <Banner tone={dropped || busy === 'anchor' ? 'warning' : 'danger'}>{error}</Banner> : null}
        <SecondaryButton
          disabled={!userProof}
          label={t('receipt.share')}
          onPress={() => void share()}
          testID="receipt-share"
        />
      </ScrollView>
    </View>
  )
}

function Proof({ proof, missing }: { proof: SignatureProof | null; missing: string }) {
  const styles = useStyles()
  const { t } = usePreferences()
  if (!proof) return <Muted>{missing}</Muted>
  return (
    <View style={styles.proof} testID="receipt-proof">
      <StatusLine tone={proof.verified ? 'verified' : 'danger'}>
        {proof.label} · {proof.verified ? t('receipt.verified') : t('receipt.notVerified')}
      </StatusLine>
      <Address short value={proof.signer} />
      <Mono>{proof.signature}</Mono>
    </View>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <Label>{label}</Label>
      {children}
    </View>
  )
}

const useStyles = makeStyles((c) => ({
  big: { ...type.amountXl, color: c.ink },
  heading: { ...type.title, color: c.ink },
  proof: { gap: space.sm },
  row: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
  screen: { backgroundColor: c.paper, flex: 1 },
  scroll: { flex: 1 },
}))
