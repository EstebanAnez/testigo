import { Address, lamports, Signature } from '@solana/kit'
import { Client } from '@wallet-ui/react-native-kit'
import { formatError } from '@/utils/format-error'

export const DEVNET_FAUCET_URL = 'https://faucet.solana.com'

export function explorerTxUrl(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`
}

export function explorerAddressUrl(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`
}

/**
 * The public devnet RPC no longer airdrops: it answers 410 "The RPC faucet is closed on this cluster".
 * Other RPCs answer abuse with HTTP 429 or a JSON-RPC error mentioning limits. Both mean: use the web faucet.
 */
export function isAirdropRateLimited(error: unknown) {
  let details = ''
  try {
    // SolanaError keeps the HTTP status and RPC message in non-enumerable fields and its context.
    details = JSON.stringify(error, (_key, value) => (typeof value === 'bigint' ? value.toString() : value))
    if (error && typeof error === 'object' && 'context' in error) {
      details += JSON.stringify((error as { context: unknown }).context, (_key, value) =>
        typeof value === 'bigint' ? value.toString() : value,
      )
    }
  } catch {
    // Unserializable error: fall back to the message only.
  }
  const text = `${formatError(error)} ${details}`.toLowerCase()
  return /429|410|too many requests|rate limit|limit reached|airdrop request limit|faucet has run dry|faucet is closed/.test(text)
}

export type AirdropResult =
  | { status: 'confirmed'; signature: Signature }
  | { status: 'rate-limited'; message: string }
  | { status: 'failed'; message: string }

export async function requestDevnetAirdrop(client: Client, address: Address, sol = 1): Promise<AirdropResult> {
  try {
    const signature = await client.rpc.requestAirdrop(address, lamports(BigInt(sol * 1_000_000_000))).send()
    await waitForConfirmation(client, signature)
    return { signature, status: 'confirmed' }
  } catch (error) {
    if (isAirdropRateLimited(error)) {
      return {
        message: `This RPC does not hand out devnet SOL right now. Open ${DEVNET_FAUCET_URL} in a browser and paste the address instead.`,
        status: 'rate-limited',
      }
    }
    return { message: formatError(error), status: 'failed' }
  }
}

/**
 * Polls getSignatureStatuses instead of using a websocket subscription, which keeps this working
 * behind RPC providers and proxies that do not offer websockets.
 */
export async function waitForConfirmation(client: Client, signature: Signature, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    let status
    try {
      const { value } = await client.rpc.getSignatureStatuses([signature]).send()
      status = value[0]
    } catch {
      // A dropped connection or DNS hiccup on one poll is not a verdict; try again until the deadline.
      await new Promise((resolve) => setTimeout(resolve, 1_500))
      continue
    }
    if (status?.err) {
      throw new Error(`Transaction failed: ${JSON.stringify(status.err)}`)
    }
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') {
      return status.confirmationStatus
    }
    await new Promise((resolve) => setTimeout(resolve, 1_500))
  }
  throw new Error('Timed out waiting for confirmation; check the explorer link before retrying')
}

/**
 * After a wallet session drops during sign-and-send, the transaction may still have landed.
 * Looks through the owner's recent transactions for one whose memo contains `memoText`.
 */
export async function findMemoSignature(
  client: Client,
  owner: Address,
  memoText: string,
  { attempts = 8, delayMs = 2_500 }: { attempts?: number; delayMs?: number } = {},
): Promise<Signature | null> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const entries = await client.rpc.getSignaturesForAddress(owner, { commitment: 'confirmed', limit: 10 }).send()
      const hit = entries.find((entry) => !entry.err && entry.memo?.includes(memoText))
      if (hit) return hit.signature
    } catch {
      // One failed poll is not an answer; keep looking until the attempts run out.
    }
    if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, delayMs))
  }
  return null
}

/** Seeker Connect reports a dropped wallet session with this code. */
export function isWalletSessionClosed(error: unknown) {
  return (error as { code?: string } | null)?.code === 'session-closed'
}
