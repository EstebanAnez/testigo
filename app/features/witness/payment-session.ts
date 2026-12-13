import type { RealToken, WitnessAsset } from './cluster-config'

/** A confirmed "real dollars" payment, kept in memory so the Receipt screen can build the deal record. */
export interface PaymentSession {
  reference: string
  recipient: string
  sender: string | null
  asset: WitnessAsset
  token: RealToken
  /** Decimal amount actually received. */
  amount: string
  signature: string
  confirmedAt: string
  deal: { fiat: string | null; rate: number | null }
}

const sessions = new Map<string, PaymentSession>()

export function savePayment(session: PaymentSession) {
  sessions.set(session.reference, session)
}

export function getPayment(reference: string | undefined): PaymentSession | undefined {
  return reference ? sessions.get(reference) : undefined
}
