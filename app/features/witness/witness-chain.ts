import { address, signature as toSignature, type Rpc, type SolanaRpcApi } from '@solana/kit'
import {
  classifyTransfer,
  senderOf,
  type ExpectedTransfer,
  type ParsedTransactionLike,
  type WitnessVerdict,
} from './witness-core'

export type Confirmation = 'processed' | 'confirmed' | 'finalized' | null

export type WatchResult =
  | { status: 'waiting' }
  | {
      status: 'found'
      signature: string
      confirmation: Confirmation
      verdict: WitnessVerdict
      sender: string | null
      blockTime: number | null
    }

type WitnessRpc = Rpc<SolanaRpcApi>

const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'

async function fetchParsed(rpc: WitnessRpc, signature: string): Promise<ParsedTransactionLike | null> {
  const tx = await rpc
    .getTransaction(toSignature(signature), {
      commitment: 'confirmed',
      encoding: 'jsonParsed',
      maxSupportedTransactionVersion: 0,
    })
    .send()
  return (tx as unknown as ParsedTransactionLike | null) ?? null
}

function receivedMint(verdict: WitnessVerdict, expectedMint: string): string {
  return verdict.kind === 'fake-token' ? (verdict.received[0]?.mint ?? expectedMint) : expectedMint
}

/**
 * One poll of a Solana Pay request: finds the first transaction that carries the reference and decides
 * what the recipient received. Works for the Token and Token-2022 programs alike (balances by owner).
 */
export async function checkReference(rpc: WitnessRpc, expected: ExpectedTransfer): Promise<WatchResult> {
  const signatures = await rpc
    .getSignaturesForAddress(address(expected.reference), { commitment: 'confirmed', limit: 10 })
    .send()
  if (signatures.length === 0) return { status: 'waiting' }
  // Newest first: the oldest is the payment that answered the request.
  const first = signatures[signatures.length - 1]!
  const tx = await fetchParsed(rpc, first.signature)
  if (!tx) return { status: 'waiting' }
  const verdict = classifyTransfer(tx, expected)
  return {
    blockTime: tx.blockTime == null ? null : Number(tx.blockTime),
    confirmation: (first.confirmationStatus as Confirmation) ?? null,
    sender: senderOf(tx, receivedMint(verdict, expected.mint)),
    signature: first.signature,
    status: 'found',
    verdict,
  }
}

/** "Verify a transaction signature": the same verdict for a pasted signature, without a reference. */
export async function verifyTransactionSignature(
  rpc: WitnessRpc,
  signature: string,
  expected: Omit<ExpectedTransfer, 'reference'>,
): Promise<WatchResult | { status: 'not-found' }> {
  const [tx, statuses] = await Promise.all([
    fetchParsed(rpc, signature),
    rpc.getSignatureStatuses([toSignature(signature)], { searchTransactionHistory: true }).send(),
  ])
  if (!tx) return { status: 'not-found' }
  const verdict = classifyTransfer(tx, { ...expected, reference: '' }, { requireReference: false })
  return {
    blockTime: tx.blockTime == null ? null : Number(tx.blockTime),
    confirmation: (statuses.value[0]?.confirmationStatus as Confirmation) ?? null,
    sender: senderOf(tx, receivedMint(verdict, expected.mint)),
    signature,
    status: 'found',
    verdict,
  }
}

export interface MintIdentity {
  mint: string
  program: 'token' | 'token-2022' | 'unknown'
  name: string | null
  symbol: string | null
  decimals: number | null
}

interface ParsedMintData {
  parsed?: {
    info?: {
      decimals?: number
      extensions?: { extension?: string; state?: { name?: string; symbol?: string } }[]
    }
  }
}

/** What a mint calls itself on chain (Token-2022 metadata extension), so the UI can say "same name, different mint". */
export async function readMintIdentity(rpc: WitnessRpc, mint: string): Promise<MintIdentity> {
  const { value } = await rpc.getAccountInfo(address(mint), { encoding: 'jsonParsed' }).send()
  if (!value) return { decimals: null, mint, name: null, program: 'unknown', symbol: null }
  return parseMintIdentity(mint, String(value.owner), value.data as ParsedMintData)
}

export function parseMintIdentity(mint: string, owner: string, data: ParsedMintData): MintIdentity {
  const info = data?.parsed?.info
  const metadata = info?.extensions?.find((entry) => entry.extension === 'tokenMetadata')?.state
  return {
    decimals: typeof info?.decimals === 'number' ? info.decimals : null,
    mint,
    name: metadata?.name ?? null,
    program: owner === TOKEN_PROGRAM ? 'token' : owner === TOKEN_2022_PROGRAM ? 'token-2022' : 'unknown',
    symbol: metadata?.symbol ?? null,
  }
}
