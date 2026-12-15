import {
  type Base64EncodedWireTransaction,
  isSolanaError,
  type Signature,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
  SOLANA_ERROR__TRANSACTION_ERROR__ALREADY_PROCESSED,
  SOLANA_ERROR__TRANSACTION_ERROR__BLOCKHASH_NOT_FOUND,
} from '@solana/kit'
import type { Client } from '@wallet-ui/react-native-kit'

/** MWA feature id of wallets that sign a transaction and hand it back instead of sending it themselves. */
export const SIGN_TRANSACTIONS_FEATURE = 'solana:signTransactions'

export interface SignedTransaction {
  signature: Signature
  wire: Base64EncodedWireTransaction
  /** From the same getLatestBlockhash response the transaction was built with. */
  lastValidBlockHeight: bigint
}

/** The blockhash ran out before the cluster took the transaction, so it can never land. */
export class TransactionExpiredError extends Error {
  readonly code = 'transaction-expired'
  constructor() {
    super('The transaction expired before it reached Solana')
  }
}

/** Every attempt failed and nothing can have landed: asking the user to try again is safe. */
export class TransactionNotSentError extends Error {
  readonly code: string
  constructor(code: string, cause: unknown) {
    super('The transaction was not sent', { cause })
    this.code = code
  }
}

const RETRYABLE = new Set(['transaction-expired', 'session-closed', 'wallet-error'])
const NOT_SENT = new Set([...RETRYABLE, 'association-failed'])

/**
 * Signs and submits; when that fails before anything could land (a slow approval outlived the blockhash, or
 * the wallet dropped), signs a freshly built transaction and submits it once more. Only for wallets that sign
 * without sending: with the app as the only sender, a failed wallet step cannot have left a transaction behind.
 */
export async function signAndSubmitFresh(
  sign: () => Promise<SignedTransaction>,
  submit: (signed: SignedTransaction) => Promise<Signature>,
): Promise<Signature> {
  const attempt = async () => submit(await sign())
  try {
    return await attempt()
  } catch (error) {
    if (!RETRYABLE.has(codeOf(error))) throw error
  }
  try {
    return await attempt()
  } catch (error) {
    const code = codeOf(error)
    throw NOT_SENT.has(code) ? new TransactionNotSentError(code, error) : error
  }
}

/**
 * Sends a signed transaction, resending the same bytes until it is confirmed (the cluster processes a signature
 * once). Throws TransactionExpiredError once the chain is past its last valid block without it. If the
 * connection is too poor to tell, returns the signature so the caller can check it later.
 */
export async function submitUntilConfirmed(
  client: Pick<Client, 'rpc'>,
  { lastValidBlockHeight, signature, wire }: SignedTransaction,
  { pollMs = 1_500, timeoutMs = 60_000 }: { pollMs?: number; timeoutMs?: number } = {},
): Promise<Signature> {
  const deadline = Date.now() + timeoutMs
  let accepted = false
  let lastError: unknown
  while (Date.now() < deadline) {
    try {
      await client.rpc.sendTransaction(wire, { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
      accepted = true
    } catch (error) {
      if (isRejected(error)) throw error
      lastError = error
    }
    try {
      // Height first: if it is past the limit and the signature is still unknown afterwards, it never landed.
      const height = await client.rpc.getBlockHeight({ commitment: 'confirmed' }).send()
      const { value } = await client.rpc.getSignatureStatuses([signature]).send()
      const status = value[0]
      if (status?.err) throw new TransactionFailedError(status.err)
      if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return signature
      if (!status && height > lastValidBlockHeight) throw new TransactionExpiredError()
    } catch (error) {
      if (error instanceof TransactionExpiredError || error instanceof TransactionFailedError) throw error
      lastError = error
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs))
  }
  if (accepted) return signature
  throw lastError
}

class TransactionFailedError extends Error {
  constructor(reason: unknown) {
    super(`Transaction failed: ${JSON.stringify(reason, (_key, value) => (typeof value === 'bigint' ? value.toString() : value))}`)
  }
}

/** A simulation failure that resending cannot fix, such as no SOL for the fee. */
function isRejected(error: unknown) {
  if (!isSolanaError(error, SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE)) return false
  // An unknown blockhash is either expired or not seen yet by this node, and "already processed" is good news:
  // the height and status checks tell which.
  return !(
    isSolanaError(error.cause, SOLANA_ERROR__TRANSACTION_ERROR__BLOCKHASH_NOT_FOUND) ||
    isSolanaError(error.cause, SOLANA_ERROR__TRANSACTION_ERROR__ALREADY_PROCESSED)
  )
}

function codeOf(error: unknown): string {
  return (error as { code?: string } | null)?.code ?? ''
}
