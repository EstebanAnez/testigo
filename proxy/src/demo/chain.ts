import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getBase58Decoder,
  getBase58Encoder,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signBytes,
  signTransactionMessageWithSigners,
  type Address,
  type Instruction,
  type KeyPairSigner,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_2022_PROGRAM_ADDRESS,
} from '@solana-program/token-2022'

/** What the demo endpoints need from Solana. Tests swap in a fake; the real one is createDemoChain. */
export interface DemoChain {
  payerAddress(): Promise<string>
  genesisHash(): Promise<string>
  balanceLamports(owner: string): Promise<bigint>
  /** True when any transaction already references this key (a Solana Pay request is paid once). */
  referenceUsed(reference: string): Promise<boolean>
  sendSol(to: string, lamports: bigint): Promise<string>
  /** Sends `amount` base units of `mint` to `to`'s associated token account, with `reference` on the transfer. */
  sendToken(args: { mint: string; to: string; amount: bigint; reference: string }): Promise<string>
  mintDecimals(mint: string): Promise<number>
  /** Ed25519 signature of `message` by the payer, base58. */
  signMessage(message: Uint8Array): Promise<string>
}

export class ChainError extends Error {}

/**
 * Real devnet implementation. The secret is read lazily through `getSecret` and only ever turned into
 * a signer: it is never logged, returned or put in an error message.
 */
export function createDemoChain(options: { rpcUrl: string; getSecret: () => string | undefined }): DemoChain {
  const rpc = createSolanaRpc(options.rpcUrl)
  let signer: Promise<KeyPairSigner> | undefined

  function payer(): Promise<KeyPairSigner> {
    if (!signer) {
      const secret = options.getSecret()
      if (!secret) throw new ChainError('demo payer is not configured')
      signer = createKeyPairSignerFromBytes(getBase58Encoder().encode(secret)).catch(() => {
        signer = undefined
        throw new ChainError('demo payer secret is malformed')
      })
    }
    return signer
  }

  async function tokenProgramOf(mint: Address): Promise<{ program: Address; decimals: number }> {
    const info = await rpc.getAccountInfo(mint, { encoding: 'jsonParsed' }).send()
    if (!info.value) throw new ChainError(`mint ${mint} not found`)
    const program = info.value.owner as Address
    if (program !== TOKEN_PROGRAM_ADDRESS && program !== TOKEN_2022_PROGRAM_ADDRESS) throw new ChainError('unexpected token program')
    const data = info.value.data as { parsed?: { info?: { decimals?: number } } }
    const decimals = data.parsed?.info?.decimals
    if (typeof decimals !== 'number') throw new ChainError('mint decimals unreadable')
    return { decimals, program }
  }

  async function send(instructions: Instruction[]): Promise<string> {
    const feePayer = await payer()
    const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
    const message = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(feePayer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions(instructions, m),
    )
    const signed = await signTransactionMessageWithSigners(message)
    try {
      await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error)
      throw new ChainError(/insufficient|debit an account|no record of a prior credit/i.test(text) ? 'payer_empty' : 'send_failed')
    }
    return getSignatureFromTransaction(signed)
  }

  return {
    async balanceLamports(owner) {
      const { value } = await rpc.getBalance(address(owner), { commitment: 'confirmed' }).send()
      return BigInt(value)
    },
    async genesisHash() {
      return rpc.getGenesisHash().send()
    },
    async mintDecimals(mint) {
      return (await tokenProgramOf(address(mint))).decimals
    },
    async payerAddress() {
      return (await payer()).address
    },
    async referenceUsed(reference) {
      const signatures = await rpc.getSignaturesForAddress(address(reference), { commitment: 'confirmed', limit: 1 }).send()
      return signatures.length > 0
    },
    async sendSol(to, lamports) {
      const source = await payer()
      return send([getTransferSolInstruction({ amount: lamports, destination: address(to), source })])
    },
    async sendToken({ mint, to, amount, reference }) {
      const authority = await payer()
      const mintAddress = address(mint)
      const owner = address(to)
      const { program, decimals } = await tokenProgramOf(mintAddress)
      const [source] = await findAssociatedTokenPda({ mint: mintAddress, owner: authority.address, tokenProgram: program })
      const [destination] = await findAssociatedTokenPda({ mint: mintAddress, owner, tokenProgram: program })
      const transfer = getTransferCheckedInstruction(
        { amount, authority, decimals, destination, mint: mintAddress, source },
        { programAddress: program },
      )
      // Solana Pay: the reference rides on the transfer instruction as a read-only, non-signer key.
      const withReference: Instruction = {
        ...transfer,
        accounts: [...(transfer.accounts ?? []), { address: address(reference), role: AccountRole.READONLY }],
      }
      return send([
        getCreateAssociatedTokenIdempotentInstruction({ ata: destination, mint: mintAddress, owner, payer: authority, tokenProgram: program }),
        withReference,
      ])
    },
    async signMessage(message) {
      const { keyPair } = await payer()
      const signature = await signBytes(keyPair.privateKey, message)
      return getBase58Decoder().decode(signature)
    },
  }
}
