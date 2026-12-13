// Creates the devnet impostor "Tether USD" (USDT) token with Token-2022 metadata, and mints a supply to the demo payer.
// The metadata URI points at docs/token/impostor-usdt.json, which says it is a worthless Testigo demo token on devnet.
import { generateKeyPairSigner, some } from '@solana/kit'
import { getCreateAccountInstruction } from '@solana-program/system'
import {
  extension,
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getInitializeMetadataPointerInstruction,
  getInitializeMintInstruction,
  getInitializeTokenMetadataInstruction,
  getMintSize,
  getMintToCheckedInstruction,
  TOKEN_2022_PROGRAM_ADDRESS,
} from '@solana-program/token-2022'
import { assertDevnet, explorerAddress, explorerTx, loadDemoPayer, readConfig, rpc, sendInstructions, writeConfig } from './lib.ts'

const NAME = 'Tether USD'
const SYMBOL = 'USDT'
const URI = 'https://raw.githubusercontent.com/EstebanAnez/testigo/main/docs/token/impostor-usdt.json'
const DECIMALS = 6
const SUPPLY = 1_000_000n * 10n ** BigInt(DECIMALS)

await assertDevnet()
const config = readConfig()
if (config.impostorMint) {
  console.log(`Impostor mint already exists: ${config.impostorMint}`)
  process.exit(0)
}
const payer = await loadDemoPayer()
const mint = await generateKeyPairSigner()

const metadataPointer = extension('MetadataPointer', { authority: some(payer.address), metadataAddress: some(mint.address) })
const tokenMetadata = extension('TokenMetadata', {
  additionalMetadata: new Map([['warning', 'Worthless Testigo demo token on devnet. Not Tether.']]),
  mint: mint.address,
  name: NAME,
  symbol: SYMBOL,
  updateAuthority: some(payer.address),
  uri: URI,
})
// The account is created with room for the pointer only; the metadata instruction reallocates, so rent covers both.
const space = BigInt(getMintSize([metadataPointer]))
const rent = await rpc.getMinimumBalanceForRentExemption(BigInt(getMintSize([metadataPointer, tokenMetadata]))).send()

const createSignature = await sendInstructions(payer, [
  getCreateAccountInstruction({ lamports: rent, newAccount: mint, payer, programAddress: TOKEN_2022_PROGRAM_ADDRESS, space }),
  getInitializeMetadataPointerInstruction({ authority: payer.address, metadataAddress: mint.address, mint: mint.address }),
  getInitializeMintInstruction({ decimals: DECIMALS, freezeAuthority: payer.address, mint: mint.address, mintAuthority: payer.address }),
  getInitializeTokenMetadataInstruction({
    metadata: mint.address,
    mint: mint.address,
    mintAuthority: payer,
    name: NAME,
    symbol: SYMBOL,
    updateAuthority: payer.address,
    uri: URI,
  }),
])
console.log(`Created impostor mint ${mint.address}: ${explorerTx(createSignature)}`)

const [payerAta] = await findAssociatedTokenPda({ mint: mint.address, owner: payer.address, tokenProgram: TOKEN_2022_PROGRAM_ADDRESS })
const mintSignature = await sendInstructions(payer, [
  getCreateAssociatedTokenIdempotentInstruction({ ata: payerAta, mint: mint.address, owner: payer.address, payer, tokenProgram: TOKEN_2022_PROGRAM_ADDRESS }),
  getMintToCheckedInstruction({ amount: SUPPLY, decimals: DECIMALS, mint: mint.address, mintAuthority: payer, token: payerAta }),
])
console.log(`Minted 1,000,000 fake USDT to the payer: ${explorerTx(mintSignature)}`)

config.impostorMint = mint.address
config.notes = { ...config.notes, impostorMint: 'Worthless Testigo demo token (Token-2022 metadata "Tether USD"/USDT), devnet only.' }
writeConfig(config)
console.log(explorerAddress(mint.address))
