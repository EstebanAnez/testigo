import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  appendTransactionMessageInstructions,
  assertIsTransactionWithBlockhashLifetime,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  getBase58Decoder,
  getBase58Encoder,
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Instruction,
  type KeyPairSigner,
  type TransactionSigner,
} from '@solana/kit'

const here = dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = join(here, '..')
export const PROXY_ENV_PATH = join(REPO_ROOT, 'proxy', '.env')
export const DEVNET_CONFIG_PATH = join(REPO_ROOT, 'scripts', 'devnet.json')

/** Devnet's genesis hash. Every script refuses to run against any other cluster. */
export const DEVNET_GENESIS_HASH = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export const RPC_URL = process.env.SOLANA_RPC_URL ?? 'https://api.devnet.solana.com'
export const WS_URL = process.env.SOLANA_WS_URL ?? RPC_URL.replace(/^http/, 'ws')

export const rpc = createSolanaRpc(RPC_URL)
export const rpcSubscriptions = createSolanaRpcSubscriptions(WS_URL)

/** Public, committed configuration: addresses only, never secrets. */
export interface DevnetConfig {
  cluster: 'devnet'
  payer?: string
  usdcMint: string
  impostorMint?: string
  recipient?: string
  notes?: Record<string, string>
}

export function readConfig(): DevnetConfig {
  return JSON.parse(readFileSync(DEVNET_CONFIG_PATH, 'utf8')) as DevnetConfig
}

export function writeConfig(config: DevnetConfig) {
  writeFileSync(DEVNET_CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`)
}

export async function assertDevnet() {
  const genesis = await rpc.getGenesisHash().send()
  if (genesis !== DEVNET_GENESIS_HASH) {
    throw new Error(`Refusing to run: RPC genesis hash ${genesis} is not devnet (${DEVNET_GENESIS_HASH})`)
  }
}

/** Reads one variable from proxy/.env without ever printing the file. */
export function readProxyEnv(name: string): string | undefined {
  if (!existsSync(PROXY_ENV_PATH)) return undefined
  for (const line of readFileSync(PROXY_ENV_PATH, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (match && match[1] === name) return match[2]!.replace(/^["']|["']$/g, '').trim() || undefined
  }
  return undefined
}

/** Appends NAME=value to proxy/.env (creating it if needed). Refuses to overwrite an existing value. */
export function appendProxyEnv(name: string, value: string) {
  if (readProxyEnv(name)) throw new Error(`${name} is already set in proxy/.env; refusing to overwrite it`)
  const current = existsSync(PROXY_ENV_PATH) ? readFileSync(PROXY_ENV_PATH, 'utf8') : ''
  const separator = current.length === 0 || current.endsWith('\n') ? '' : '\n'
  writeFileSync(PROXY_ENV_PATH, `${current}${separator}${name}=${value}\n`)
}

export async function loadDemoPayer(): Promise<KeyPairSigner> {
  const secret = readProxyEnv('DEMO_PAYER_SECRET')
  if (!secret) throw new Error('DEMO_PAYER_SECRET is not set in proxy/.env; run create-demo-payer.ts first')
  return createKeyPairSignerFromBytes(getBase58Encoder().encode(secret))
}

/** Generates an extractable Ed25519 keypair and returns its 64 byte secret (seed + public key) in base58. */
export async function generateSecretKeyBase58(): Promise<string> {
  const pair = (await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])) as CryptoKeyPair
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
  const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const seed = pkcs8.slice(pkcs8.length - 32)
  const secret = new Uint8Array(64)
  secret.set(seed, 0)
  secret.set(publicKey, 32)
  return getBase58Decoder().decode(secret)
}

export async function sendInstructions(feePayer: TransactionSigner, instructions: Instruction[]) {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  const signed = await signTransactionMessageWithSigners(message)
  assertIsTransactionWithBlockhashLifetime(signed)
  await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, { commitment: 'confirmed' })
  return getSignatureFromTransaction(signed)
}

export function explorerTx(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`
}

export function explorerAddress(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`
}

export function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 ? process.argv[index + 1] : undefined
}
