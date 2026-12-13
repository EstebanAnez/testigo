// Spike, sender side: pays a Solana Pay transfer request the way a counterparty's wallet would.
// Sends --token usdc|impostor, --amount (decimal) to --to (default: config.recipient), with a fresh
// reference public key appended to the transfer instruction as a read-only, non-signer account.
// Usage: npx tsx send-referenced-transfer.ts --token usdc --amount 1.5 [--to <address>]
import { AccountRole, address, generateKeyPairSigner, type Address, type Instruction } from '@solana/kit'
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_2022_PROGRAM_ADDRESS,
} from '@solana-program/token-2022'
import { encodeTransferRequestUrl, toBaseUnits } from '../app/features/witness/witness-core.ts'
import { arg, assertDevnet, explorerTx, loadDemoPayer, readConfig, rpc, sendInstructions } from './lib.ts'

await assertDevnet()
const config = readConfig()
const token = arg('token')
const amount = arg('amount') ?? '1'
const to = arg('to') ?? config.recipient
if (!to) throw new Error('--to <address> is required (or set "recipient" in devnet.json)')
const mintAddress = token === 'usdc' ? config.usdcMint : token === 'impostor' ? config.impostorMint : undefined
if (!mintAddress) throw new Error('--token must be usdc or impostor (create the impostor mint first)')

const payer = await loadDemoPayer()
const mint = address(mintAddress)
const recipient = address(to)

// Classic SPL Token (Circle USDC) or Token-2022 (impostor): read it from the mint account's owner.
const mintInfo = await rpc.getAccountInfo(mint, { encoding: 'jsonParsed' }).send()
if (!mintInfo.value) throw new Error(`mint ${mint} not found on devnet`)
const tokenProgram = mintInfo.value.owner as Address
if (tokenProgram !== TOKEN_PROGRAM_ADDRESS && tokenProgram !== TOKEN_2022_PROGRAM_ADDRESS) throw new Error(`unexpected token program ${tokenProgram}`)
const decimals = (mintInfo.value.data as { parsed: { info: { decimals: number } } }).parsed.info.decimals

const reference = (await generateKeyPairSigner()).address
const url = encodeTransferRequestUrl({ amount, label: 'Testigo spike', recipient, references: [reference], splToken: mint })

const [source] = await findAssociatedTokenPda({ mint, owner: payer.address, tokenProgram })
const [destination] = await findAssociatedTokenPda({ mint, owner: recipient, tokenProgram })
const transfer = getTransferCheckedInstruction(
  { amount: toBaseUnits(amount, decimals), authority: payer, decimals, destination, mint, source },
  { programAddress: tokenProgram },
)
// Solana Pay: the reference is a read-only, non-signer key on the transfer instruction.
const transferWithReference: Instruction = {
  ...transfer,
  accounts: [...(transfer.accounts ?? []), { address: reference, role: AccountRole.READONLY }],
}
const signature = await sendInstructions(payer, [
  getCreateAssociatedTokenIdempotentInstruction({ ata: destination, mint, owner: recipient, payer, tokenProgram }),
  transferWithReference,
])
console.log(JSON.stringify({ amount, mint, reference, signature, token, url }, null, 2))
console.log(explorerTx(signature))
