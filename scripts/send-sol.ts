// Sends devnet SOL from the demo payer to an address (for example the emulator's Fake Wallet, so it can pay fees).
// Usage: npx tsx send-sol.ts --to <address> --sol 0.2
import { address, lamports } from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import { arg, assertDevnet, explorerTx, loadDemoPayer, sendInstructions } from './lib.ts'

await assertDevnet()
const to = arg('to')
const sol = Number(arg('sol') ?? '0.1')
if (!to) throw new Error('--to <address> is required')
if (!(sol > 0 && sol <= 1)) throw new Error('--sol must be between 0 and 1 (devnet faucet SOL is scarce)')
const payer = await loadDemoPayer()
const signature = await sendInstructions(payer, [
  getTransferSolInstruction({ amount: lamports(BigInt(Math.round(sol * 1e9))), destination: address(to), source: payer }),
])
console.log(`Sent ${sol} SOL to ${to}: ${explorerTx(signature)}`)
