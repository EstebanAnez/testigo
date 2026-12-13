import Clipboard from '@react-native-clipboard/clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Banner, Card, Label, Muted, PrimaryButton, SecondaryButton, Segmented } from '@/components/ui'
import { colors, font, radius, space, TOUCH } from '@/constants/theme'
import { usePreferences } from '@/features/preferences/preferences-provider'
import { formatError } from '@/utils/format-error'
import { ACTIVE_CLUSTER, type WitnessAsset } from './cluster-config'
import { verifyTransactionSignature, type WatchResult } from './witness-chain'
import { toBaseUnits } from './witness-core'
import { ConnectWalletCard, DevnetNote, JudgeBanner, Mono, shortAddress, WitnessResultView } from './witness-ui'

/** Judge mode pays at most this many test tokens (proxy cap). */
export const JUDGE_MAX_TOKENS = 50

/** Plain decimal with at most 6 decimals and more than 0, or null. */
export function normalizeAmount(text: string | undefined): string | null {
  const value = (text ?? '').trim().replace(',', '.')
  if (!/^\d{1,9}(\.\d{1,6})?$/.test(value) || Number(value) <= 0) return null
  return value.replace(/^0+(?=\d)/, '')
}

const SIGNATURE_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/

export function WitnessTabScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ amount?: string; asset?: string }>()
  const { t } = usePreferences()
  const { account, client } = useSeekerWallet()
  const [amountText, setAmountText] = useState(params.amount ?? '10')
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
    } catch (error) {
      setVerifyResult({ message: formatError(error), status: 'error' })
    } finally {
      setVerifying(false)
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={styles.title}>
          {t('witness.tabTitle')}
        </Text>
        <Text style={styles.body}>{t('witness.tabIntro')}</Text>
        <JudgeBanner />

        {!account ? (
          <ConnectWalletCard />
        ) : (
          <>
            <Card testID="request-form">
              <Label>{t('witness.yourWallet')}</Label>
              <Mono testID="witness-wallet">{shortAddress(account.address)}</Mono>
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
              onPress={() => amount && router.push({ params: { amount, asset }, pathname: '/witness' })}
              testID="show-qr"
            />

            <Card testID="verify-card">
              <Text style={styles.heading}>{t('witness.verifyTitle')}</Text>
              <Text style={styles.body}>{t('witness.verifyBody', { amount: amount ?? '—', symbol: token.symbol })}</Text>
              <TextInput
                accessibilityLabel={t('witness.verifyTitle')}
                autoCapitalize="none"
                autoCorrect={false}
                multiline
                onChangeText={setSignatureText}
                placeholder={t('witness.verifyPlaceholder')}
                placeholderTextColor={colors.textMuted}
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

const styles = StyleSheet.create({
  actions: { alignItems: 'center', flexDirection: 'row', gap: space.md },
  body: { ...font.body, color: colors.text },
  content: { gap: space.lg, padding: space.lg, paddingBottom: space.xxl },
  error: { ...font.small, color: colors.danger },
  heading: { ...font.heading, color: colors.text },
  input: {
    ...font.heading,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1.5,
    color: colors.text,
    minHeight: TOUCH,
    paddingHorizontal: space.md,
  },
  inputMissing: { borderColor: colors.danger },
  screen: { backgroundColor: colors.bg, flex: 1 },
  signatureInput: { ...font.small, fontFamily: 'monospace', minHeight: 72, textAlignVertical: 'top' },
  title: { ...font.title, color: colors.text },
})
