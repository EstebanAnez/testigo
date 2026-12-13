// Creates the devnet demo payer for judge mode. The secret goes only to proxy/.env; only the public key is printed.
import { createKeyPairSignerFromBytes, getBase58Encoder } from '@solana/kit'
import { appendProxyEnv, assertDevnet, explorerAddress, generateSecretKeyBase58, readConfig, readProxyEnv, writeConfig } from './lib.ts'

await assertDevnet()
if (readProxyEnv('DEMO_PAYER_SECRET')) {
  console.log('DEMO_PAYER_SECRET already exists in proxy/.env; keeping it.')
} else {
  const secret = await generateSecretKeyBase58()
  appendProxyEnv('DEMO_PAYER_SECRET', secret)
  console.log('Wrote DEMO_PAYER_SECRET to proxy/.env (not printed).')
}
const payer = await createKeyPairSignerFromBytes(getBase58Encoder().encode(readProxyEnv('DEMO_PAYER_SECRET')!))
const config = readConfig()
config.payer = payer.address
writeConfig(config)
console.log(`Demo payer public key: ${payer.address}`)
console.log(explorerAddress(payer.address))
