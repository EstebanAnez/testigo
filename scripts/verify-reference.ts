// Spike, Testigo side: knows only the request (recipient, expected mint, amount, reference).
// Finds the payment with getSignaturesForAddress(reference), fetches the parsed transaction, and
// classifies it as real dollars, short amount or fake token.
// Usage: npx tsx verify-reference.ts --reference <address> --amount 1.5 [--to <address>] [--expect usdc]
import { address, type Signature } from '@solana/kit'
import { classifyTransfer, formatBaseUnits, toBaseUnits, type ParsedTransactionLike } from '../app/features/witness/witness-core.ts'
import { arg, assertDevnet, explorerTx, readConfig, rpc } from './lib.ts'

await assertDevnet()
const config = readConfig()
const referenceArg = arg('reference')
const to = arg('to') ?? config.recipient
if (!referenceArg || !to) throw new Error('--reference and --to (or config.recipient) are required')
const expectedMint = arg('expect') === 'impostor' ? config.impostorMint! : config.usdcMint
const amount = arg('amount') ?? '1'

const signatures = await rpc.getSignaturesForAddress(address(referenceArg), { commitment: 'confirmed', limit: 10 }).send()
if (signatures.length === 0) {
  console.log('No transaction references this key yet (still waiting).')
  process.exit(3)
}
const oldest = signatures[signatures.length - 1]!
const tx = await rpc
  .getTransaction(oldest.signature as Signature, { commitment: 'confirmed', encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 })
  .send()
if (!tx) throw new Error('transaction not found')
const verdict = classifyTransfer(tx as unknown as ParsedTransactionLike, {
  amount: toBaseUnits(amount, 6),
  mint: expectedMint,
  recipient: to,
  reference: referenceArg,
})
const readable =
  verdict.kind === 'real'
    ? `REAL: received ${formatBaseUnits(verdict.received, 6)} of the expected mint`
    : verdict.kind === 'short'
      ? `SHORT: received ${formatBaseUnits(verdict.received, 6)}, missing ${formatBaseUnits(verdict.missing, 6)}`
      : verdict.kind === 'fake-token'
        ? `FAKE TOKEN: received ${verdict.received.map((r) => `${formatBaseUnits(r.amount, r.decimals)} of mint ${r.mint}`).join(', ')}; expected mint ${expectedMint}`
        : verdict.kind.toUpperCase()
console.log(JSON.stringify({ confirmation: oldest.confirmationStatus, signature: oldest.signature, verdict: verdict.kind }, null, 2))
console.log(readable)
console.log(explorerTx(oldest.signature))
