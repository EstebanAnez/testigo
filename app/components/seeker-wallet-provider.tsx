import {
  DappIdentity,
  SeekerConnect,
  SeekerSignInPayload,
  SeekerSignInResult,
  StoredAuthorization,
  WalletAvailability,
} from '@solana-mobile/seeker-connect-react-native'
import {
  Address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createTransactionMessage,
  getBase58Decoder,
  getTransactionEncoder,
  Instruction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Client, SolanaCluster } from '@wallet-ui/react-native-kit'
import { createContext, PropsWithChildren, useContext, useMemo } from 'react'
import { retryOnce, walletErrorCode, withWalletHandoff } from '@/modules/wallet-handoff'
import { createFallbackClient } from '@/utils/rpc-fallback'

export interface SeekerWalletAccount {
  address: Address
  label: string
}

export interface SeekerWalletContextValue {
  account?: SeekerWalletAccount
  chain: string
  client: Client
  connect: () => Promise<SeekerWalletAccount>
  disconnect: () => Promise<void>
  /** True when a wallet-issued auth token is cached, so calls reauthorize without a consent prompt. */
  hasStoredAuthToken: boolean
  identity: DappIdentity
  sendTransactions: (instructions: Instruction[]) => Promise<string>
  signIn: (payload?: SeekerSignInPayload) => Promise<SeekerSignInResult>
  signMessages: (message: Uint8Array) => Promise<Uint8Array>
  walletAvailability: () => Promise<WalletAvailability>
}

const SeekerWalletContext = createContext<SeekerWalletContextValue>({} as SeekerWalletContextValue)

export function useSeekerWallet() {
  return useContext(SeekerWalletContext)
}

export function SeekerWalletProvider({
  children,
  cluster,
  identity,
}: PropsWithChildren<{ cluster: SolanaCluster; identity: DappIdentity }>) {
  const chain = cluster.id
  const queryClient = useQueryClient()
  const queryKey = useMemo(() => ['seeker-authorization', chain], [chain])
  const { data: authorization } = useQuery({
    queryKey,
    queryFn: async () => {
      await SeekerConnect.configure({ chain, identity })
      const restored = await SeekerConnect.restore()
      return restored?.chain === chain ? restored : null
    },
  })
  const client = useMemo(() => createFallbackClient(cluster), [cluster])

  const value = useMemo<SeekerWalletContextValue>(() => {
    const account = toAccount(authorization)

    async function seeker() {
      await SeekerConnect.configure({ chain, identity })
      return SeekerConnect
    }

    async function setAuthorization(next: StoredAuthorization | null) {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, next)
    }

    function connected() {
      if (!account) throw new Error('Connect a wallet first')
      return account
    }

    return {
      account,
      chain,
      client,
      async connect() {
        // A dropped session is safe to retry once: nothing was granted or signed yet.
        const next = await retryOnce(() => withWalletHandoff(async () => (await seeker()).connect()), sessionClosed)
        await setAuthorization(next)
        return toAccount(next)!
      },
      async disconnect() {
        await (await seeker()).disconnect()
        await setAuthorization(null)
      },
      hasStoredAuthToken: Boolean(authorization?.authToken),
      identity,
      async sendTransactions(instructions) {
        const { address } = connected()
        async function buildAndSend() {
          // 'confirmed' is the newest usable blockhash: it gives a slow approval in the wallet the most time
          // before the transaction expires (about 150 blocks).
          const { value: latestBlockhash } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
          const transaction = pipe(
            createTransactionMessage({ version: 0 }),
            (message) => setTransactionMessageFeePayer(address, message),
            (message) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, message),
            (message) => appendTransactionMessageInstructions(instructions, message),
            compileTransaction,
          )
          const payload = new Uint8Array(getTransactionEncoder().encode(transaction))
          const [signature] = await withWalletHandoff(async () => (await seeker()).signAndSendTransactions([payload]))
          return getBase58Decoder().decode(signature)
        }
        // The wallet could not submit (usually an expired blockhash after a slow approval), so nothing landed:
        // build a fresh transaction once. A dropped session is not retried here, because the first one may
        // have landed; callers check the chain first.
        return retryOnce(buildAndSend, (error) => walletErrorCode(error) === 'wallet-error')
      },
      async signIn(payload) {
        const client = await seeker()
        const result = await withWalletHandoff(() => client.signIn(payload))
        await setAuthorization(await client.restore())
        return result
      },
      async signMessages(message) {
        const { address } = connected()
        const [signed] = await retryOnce(
          () => withWalletHandoff(async () => (await seeker()).signMessages([address], [message])),
          sessionClosed,
        )
        return signed
      },
      async walletAvailability() {
        return (await seeker()).walletAvailability()
      },
    }
  }, [authorization, chain, client, identity, queryClient, queryKey])

  return <SeekerWalletContext.Provider value={value}>{children}</SeekerWalletContext.Provider>
}

function sessionClosed(error: unknown) {
  return walletErrorCode(error) === 'session-closed'
}

function toAccount(authorization: StoredAuthorization | null | undefined): SeekerWalletAccount | undefined {
  const account = authorization?.accounts[0]
  return account ? { address: account.address as Address, label: account.label ?? account.address } : undefined
}
