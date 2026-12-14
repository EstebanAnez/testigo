import Clipboard from '@react-native-clipboard/clipboard'
import { WalletAvailability } from '@solana-mobile/seeker-connect-react-native'
import { SafeSeekerConnectButton } from '@/components/safe-seeker-connect-button'
import { getAddMemoInstruction } from '@solana-program/memo'
import { Address, getBase58Decoder, Signature } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { AppActionButton } from '@/components/app-action-button'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { palettes } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { appStyles } from '@/constants/app-styles'
import { lamportsToSol } from '@/utils/lamports-to-sol'
import {
  DEVNET_FAUCET_URL,
  explorerAddressUrl,
  explorerTxUrl,
  requestDevnetAirdrop,
  waitForConfirmation,
} from '@/utils/devnet'
import { formatError } from '@/utils/format-error'
import { extractMessageSignature, verifyMessageSignature } from '@/utils/verify-signed-message'

interface Results {
  messageSignature?: string
  messageVerified?: boolean
  siwsVerified?: boolean
  txSignature?: string
}

export function DevWalletPanel() {
  const wallet = useSeekerWallet()
  const { account, client } = wallet
  const [results, setResults] = useState<Results>({})
  const [connectError, setConnectError] = useState<string | null>(null)

  const availability = useQuery<WalletAvailability>({
    queryKey: ['dev', 'wallet-availability'],
    queryFn: () => wallet.walletAvailability(),
  })

  const balance = useQuery({
    enabled: Boolean(account),
    queryKey: ['dev', 'balance', account?.address],
    queryFn: async () => (await client.rpc.getBalance(account!.address).send()).value,
  })

  async function connect() {
    setConnectError(null)
    try {
      await wallet.connect()
    } catch (error) {
      // 'cancelled' is a normal outcome (the user closed the overlay); the SDK shows its own dialog for others.
      if ((error as { code?: string }).code !== 'cancelled') {
        setConnectError(formatError(error))
      }
    }
  }

  return (
    <View style={appStyles.stack}>
      <Text style={appStyles.title}>Wallet (devnet)</Text>
      <View style={appStyles.card}>
        <Text>RPC: {AppConfig.rpcUrl}</Text>
        <Text>
          Wallet on device: {availability.data ?? (availability.isError ? 'unknown' : '...')}
          {availability.data === 'other' ? ' (no Seeker wallet; Mobile Wallet Adapter fallback)' : ''}
        </Text>
        <Text>Stored auth token: {wallet.hasStoredAuthToken ? 'yes (reauthorizes silently)' : 'no'}</Text>
      </View>

      {account ? (
        <View style={appStyles.stack}>
          <View style={appStyles.card}>
            <Text>Address</Text>
            <CopyableValue value={account.address} />
            <Text>
              Balance:{' '}
              {balance.data !== undefined ? `${lamportsToSol(balance.data)} SOL` : balance.isError ? 'error' : '...'}
            </Text>
            <Link label="Address on explorer" url={explorerAddressUrl(account.address)} />
          </View>

          <AppActionButton
            title="Sign In With Solana"
            onPress={async () => {
              const result = await wallet.signIn({
                address: account.address,
                chainId: wallet.chain,
                issuedAt: new Date().toISOString(),
                nonce: Math.random().toString(36).slice(2, 12),
                statement: 'Sign in to Testigo (devnet developer check)',
                uri: wallet.identity.uri,
              })
              const verified = await verifyMessageSignature(
                result.address as Address,
                result.signedMessage,
                result.signature,
              )
              setResults((previous) => ({ ...previous, siwsVerified: verified }))
              return {
                description: `${result.address}; signature verified locally: ${verified ? 'yes' : 'NO'}`,
                status: verified ? 'success' : 'danger',
                title: 'SIWS',
              } as const
            }}
          />

          <AppActionButton
            title="Sign message + verify (ed25519)"
            onPress={async () => {
              const message = new TextEncoder().encode(
                `Testigo devnet check\nAddress: ${account.address}\nTime: ${new Date().toISOString()}`,
              )
              const signed = await wallet.signMessages(message)
              const signature = extractMessageSignature(message, signed)
              const verified = await verifyMessageSignature(account.address, message, signature)
              const encoded = getBase58Decoder().decode(signature)
              setResults((previous) => ({ ...previous, messageSignature: encoded, messageVerified: verified }))
              return {
                description: verified ? 'valid ed25519 signature' : 'signature did NOT verify',
                status: verified ? 'success' : 'danger',
                title: 'Sign message',
              } as const
            }}
          />

          <AppActionButton
            title="Airdrop 1 devnet SOL"
            onPress={async () => {
              const result = await requestDevnetAirdrop(client, account.address)
              await balance.refetch()
              if (result.status === 'confirmed') {
                return { description: result.signature, status: 'success', title: 'Airdrop confirmed' } as const
              }
              if (result.status === 'rate-limited') {
                Clipboard.setString(account.address)
                return {
                  description: `${result.message} (address copied)`,
                  status: 'danger',
                  title: 'Rate limited',
                } as const
              }
              return { description: result.message, status: 'danger', title: 'Airdrop failed' } as const
            }}
          />
          <Link label={`Fallback: ${DEVNET_FAUCET_URL}`} url={DEVNET_FAUCET_URL} />

          <AppActionButton
            title="Sign and send devnet memo"
            onPress={async () => {
              const memo = `Testigo devnet check ${new Date().toISOString()}`
              const signature = await wallet.sendTransactions([getAddMemoInstruction({ memo })])
              setResults((previous) => ({ ...previous, txSignature: signature }))
              const confirmation = await waitForConfirmation(client, signature as Signature)
              await balance.refetch()
              return { description: `${confirmation}: ${signature}`, status: 'success', title: 'Memo sent' } as const
            }}
          />

          <View style={appStyles.card}>
            <Text style={{ fontWeight: 'bold' }}>Results</Text>
            <Text>SIWS verified: {format(results.siwsVerified)}</Text>
            <Text>Message signature (verified: {format(results.messageVerified)}):</Text>
            {results.messageSignature ? <CopyableValue value={results.messageSignature} /> : <Text>-</Text>}
            <Text>Transaction signature:</Text>
            {results.txSignature ? (
              <>
                <CopyableValue value={results.txSignature} />
                <Link label="Open on explorer.solana.com (devnet)" url={explorerTxUrl(results.txSignature)} />
              </>
            ) : (
              <Text>-</Text>
            )}
          </View>

          <AppActionButton
            title="Disconnect"
            onPress={async () => {
              await wallet.disconnect()
              setResults({})
              return { description: 'Forgot the stored authorization', status: 'success', title: 'Disconnected' } as const
            }}
          />
        </View>
      ) : (
        <View style={appStyles.stack}>
          <SafeSeekerConnectButton onPress={() => void connect()} style={{ height: 56 }} testID="connect-with-seeker" />
          {connectError ? <Text style={appStyles.textDanger}>Connect failed: {connectError}</Text> : null}
        </View>
      )}
    </View>
  )
}

function format(value: boolean | undefined) {
  return value === undefined ? '-' : value ? 'yes' : 'NO'
}

function CopyableValue({ value }: { value: string }) {
  return (
    <Pressable accessibilityHint="Copies to clipboard" onPress={() => Clipboard.setString(value)}>
      <Text selectable style={{ fontFamily: 'monospace', fontSize: 12 }}>
        {value}
      </Text>
    </Pressable>
  )
}

function Link({ label, url }: { label: string; url: string }) {
  return (
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(url)} style={{ color: palettes.light.brand }}>
      {label}
    </Text>
  )
}
