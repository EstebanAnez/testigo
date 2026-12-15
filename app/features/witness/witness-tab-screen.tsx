import Clipboard from '@react-native-clipboard/clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Address } from '@/components/address'
import { Illustration } from '@/components/illustrations'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Banner, Body, Card, Label, Muted, PrimaryButton, screenContent, SecondaryButton, Segmented, Title } from '@/components/ui'
import { fonts, makeStyles, radius, space, TOUCH, type, useTheme } from '@/constants/theme'
import { dealFromResult } from '@/features/deals/deals-core'
import { recordDeal } from '@/features/deals/deals-store'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatError } from '@/utils/format-error'
import { normalizeAmount } from './amount'
import { ACTIVE_CLUSTER, type WitnessAsset } from './cluster-config'
import { verifyTransactionSignature, type WatchResult } from './witness-chain'
import { toBaseUnits } from './witness-core'
import { ConnectWalletCard, DevnetNote, JudgeBanner, WitnessResultView } from './witness-ui'

const SIGNATURE_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/

export function WitnessTabScreen() {
  const styles = useStyles()
  const { c } = useTheme()
  const router = useRouter()
  const params = useLocalSearchParams<{ amount?: string; asset?: string }>()
  const { t } = usePreferences()
  const { account, client } = useSeekerWallet()
  const [amountText, setAmountText] = useState(params.amount ?? '1')
  const [asset, setAsset] = useState<WitnessAsset>(params.asset === 'USDC' ? 'USDC' : 'USDT')
  const [signatureText, setSignatureText] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verifyResult, setVerifyResult] = useState<WatchResult | { status: 'not-found' } | { status: 'error'; message: string } | null>(null)
  const amount = normalizeAmount(amountText)
  const token = ACTIVE_CLUSTER.real[asset]

  async function verify() {
    if (!account || !amount) return
    setVerifying(true)
    setVerifyResult(null)
    try {
      const result = await verifyTransactionSignature(client.rpc, signatureText.trim(), {
        amount: toBaseUnits(amount, token.decimals),
        mint: token.mint,
        recipient: account.address,
      })
      setVerifyResult(result)
      const deal = result.status === 'found' ? dealFromResult(result, { asset, expected: amount, now: Date.now(), token }) : null
      if (deal) void recordDeal(deal)
    } catch (error) {
      setVerifyResult({ message: formatError(error), status: 'error' })
    } finally {
      setVerifying(false)
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={screenContent} keyboardShouldPersistTaps="handled">
        <View style={styles.titleRow}>
          <Title>{t('witness.tabTitle')}</Title>
          <Pressable accessibilityRole="link" hitSlop={space.md} onPress={() => router.push('/deals')} testID="open-deals">
            <Text style={styles.dealsLink}>{t('deals.title')}</Text>
          </Pressable>
        </View>
        <View style={styles.intro} testID="witness-intro">
          <Illustration name="witness-qr" size={96} />
          <Body style={styles.introText}>{t('witness.tabIntro')}</Body>
        </View>
        <JudgeBanner />

        {!account ? (
          <ConnectWalletCard />
        ) : (
          <>
            <Card testID="request-form">
              <Label>{t('witness.yourWallet')}</Label>
              <Address short testID="witness-wallet" value={account.address} />
              <Label>{t('witness.amountLabel')}</Label>
              <TextInput
                accessibilityLabel={t('witness.amountLabel')}
                inputMode="decimal"
                keyboardType="decimal-pad"
                onChangeText={setAmountText}
                style={[styles.input, !amount && styles.inputMissing]}
                testID="witness-amount"
                value={amountText}
              />
              {!amount ? <Text style={styles.error}>{t('witness.amountInvalid')}</Text> : null}
              <Label>{t('witness.assetLabel')}</Label>
              <Segmented<WitnessAsset>
                accessibilityLabel={t('witness.assetLabel')}
                onChange={setAsset}
                options={[
                  { label: 'USDT', value: 'USDT' },
                  { label: 'USDC', value: 'USDC' },
                ]}
                testIDPrefix="witness-asset"
                value={asset}
              />
              <DevnetNote />
            </Card>
            <PrimaryButton
              disabled={!amount}
              label={t('witness.showQr')}
              onPress={() => amount && router.push({ params: { amount, asset }, pathname: '/witness-request' })}
              testID="show-qr"
            />

            <Card testID="verify-card">
              <Text style={styles.heading}>{t('witness.verifyTitle')}</Text>
              <Body>{t('witness.verifyBody', { amount: amount ?? '—', symbol: token.symbol })}</Body>
              <TextInput
                accessibilityLabel={t('witness.verifyTitle')}
                autoCapitalize="none"
                autoCorrect={false}
                multiline
                onChangeText={setSignatureText}
                placeholder={t('witness.verifyPlaceholder')}
                placeholderTextColor={c.inkMuted}
                style={[styles.input, styles.signatureInput]}
                testID="verify-input"
                value={signatureText}
              />
              <View style={styles.actions}>
                <SecondaryButton
                  label={t('check.paste')}
                  onPress={() => void Clipboard.getString().then((text) => setSignatureText(text.trim()))}
                  testID="verify-paste"
                />
                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    busy={verifying}
                    disabled={!SIGNATURE_PATTERN.test(signatureText.trim()) || !amount}
                    label={t('witness.verifyButton')}
                    onPress={() => void verify()}
                    testID="verify-button"
                  />
                </View>
              </View>
              {signatureText.trim() && !SIGNATURE_PATTERN.test(signatureText.trim()) ? (
                <Muted>{t('witness.verifyInvalid')}</Muted>
              ) : null}
            </Card>
            {verifyResult?.status === 'found' ? (
              <WitnessResultView asset={asset} requestedAmount={amount} result={verifyResult} token={token} />
            ) : verifyResult?.status === 'not-found' ? (
              <Banner testID="verify-not-found" tone="warning">
                {t('witness.verifyNotFound')}
              </Banner>
            ) : verifyResult?.status === 'error' ? (
              <Banner tone="danger">{verifyResult.message}</Banner>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles((c) => ({
  intro: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  introText: { flex: 1 },
  actions: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  dealsLink: { ...type.bodyStrong, color: c.brand },
  error: { ...type.label, color: c.danger },
  heading: { ...type.bodyStrong, color: c.ink },
  input: {
    ...type.amount,
    backgroundColor: c.card,
    borderColor: c.controlBorder,
    borderRadius: radius.input,
    borderWidth: 1.5,
    color: c.ink,
    minHeight: TOUCH + 8,
    paddingHorizontal: space.md,
  },
  inputMissing: { borderColor: c.danger },
  screen: { backgroundColor: c.paper, flex: 1 },
  signatureInput: { ...type.address, fontFamily: fonts.mono, minHeight: 72, textAlignVertical: 'top' },
  titleRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
}))
