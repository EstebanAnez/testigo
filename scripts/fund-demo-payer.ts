// Airdrops devnet SOL to the demo payer. On rate limits, prints the faucet fallback instead of retrying in a loop.
import { lamports } from '@solana/kit'
import { arg, assertDevnet, loadDemoPayer, rpc } from './lib.ts'

await assertDevnet()
const payer = await loadDemoPayer()
const sol = Number(arg('sol') ?? '1')
const before = (await rpc.getBalance(payer.address).send()).value
console.log(`Payer ${payer.address} balance: ${Number(before) / 1e9} SOL`)
try {
  const signature = await rpc.requestAirdrop(payer.address, lamports(BigInt(Math.round(sol * 1e9)))).send()
  for (let i = 0; i < 30; i++) {
    const status = (await rpc.getSignatureStatuses([signature]).send()).value[0]
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') break
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
  const after = (await rpc.getBalance(payer.address).send()).value
  console.log(`Airdrop ${signature} -> balance ${Number(after) / 1e9} SOL`)
} catch (error) {
  const text = String((error as Error).message ?? error)
  console.log(`Airdrop failed (${text.slice(0, 160)}).`)
  console.log(`Fallback: open https://faucet.solana.com in a browser and send devnet SOL to ${payer.address}`)
  process.exitCode = 2
}
