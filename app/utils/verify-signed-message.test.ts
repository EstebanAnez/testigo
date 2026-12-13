import { generateKeyPairSigner, getAddressFromPublicKey, generateKeyPair, signBytes } from '@solana/kit'
import { describe, expect, it } from 'vitest'
import { extractMessageSignature, verifyMessageSignature } from './verify-signed-message'

async function signedFixture(text: string) {
  const keyPair = await generateKeyPair()
  const address = await getAddressFromPublicKey(keyPair.publicKey)
  const message = new TextEncoder().encode(text)
  const signature = await signBytes(keyPair.privateKey, message)
  return { address, message, signature }
}

describe('extractMessageSignature', () => {
  it('returns a bare 64 byte signature unchanged', () => {
    const signature = new Uint8Array(64).fill(7)
    expect(extractMessageSignature(new Uint8Array([1, 2, 3]), signature)).toEqual(signature)
  })

  it('strips the message from an MWA signed payload (message + signature)', () => {
    const message = new Uint8Array([1, 2, 3])
    const signature = new Uint8Array(64).fill(9)
    expect(extractMessageSignature(message, new Uint8Array([...message, ...signature]))).toEqual(signature)
  })

  it('rejects a payload whose message prefix was altered', () => {
    const signed = new Uint8Array([1, 2, 4, ...new Uint8Array(64)])
    expect(() => extractMessageSignature(new Uint8Array([1, 2, 3]), signed)).toThrow(/different message/)
  })

  it('rejects an unexpected length', () => {
    expect(() => extractMessageSignature(new Uint8Array([1]), new Uint8Array(10))).toThrow(/Unexpected/)
  })
})

describe('verifyMessageSignature', () => {
  it('accepts a valid Ed25519 signature', async () => {
    const { address, message, signature } = await signedFixture('Testigo dev check')
    await expect(verifyMessageSignature(address, message, signature)).resolves.toBe(true)
  })

  it('rejects a signature over a different message', async () => {
    const { address, signature } = await signedFixture('Testigo dev check')
    await expect(verifyMessageSignature(address, new TextEncoder().encode('tampered'), signature)).resolves.toBe(false)
  })

  it('rejects a signature from a different key', async () => {
    const { message, signature } = await signedFixture('Testigo dev check')
    const other = await generateKeyPairSigner()
    await expect(verifyMessageSignature(other.address, message, signature)).resolves.toBe(false)
  })
})
