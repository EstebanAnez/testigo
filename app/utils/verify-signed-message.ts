import { Address, assertIsSignatureBytes, getPublicKeyFromAddress, verifySignature } from '@solana/kit'

const SIGNATURE_LENGTH = 64

/**
 * Mobile Wallet Adapter's sign_messages returns each payload with the Ed25519 signature appended.
 * Some wallets return only the 64 byte signature. Accept both, and reject anything else so a
 * wallet that changed the message can never pass as valid.
 */
export function extractMessageSignature(message: Uint8Array, signed: Uint8Array): Uint8Array {
  if (signed.length === SIGNATURE_LENGTH) {
    return signed
  }
  if (signed.length === message.length + SIGNATURE_LENGTH) {
    const prefix = signed.subarray(0, message.length)
    if (!prefix.every((byte, index) => byte === message[index])) {
      throw new Error('The wallet returned a different message than the one it was asked to sign')
    }
    return signed.slice(message.length)
  }
  throw new Error(`Unexpected signed payload length ${signed.length} for a ${message.length} byte message`)
}

/** Verifies an Ed25519 signature locally against the signer's address (its public key). */
export async function verifyMessageSignature(address: Address, message: Uint8Array, signature: Uint8Array) {
  assertIsSignatureBytes(signature)
  const publicKey = await getPublicKeyFromAddress(address)
  return verifySignature(publicKey, signature, message)
}
