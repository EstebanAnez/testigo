import { requireOptionalNativeModule } from 'expo'

interface WalletHandoffNative {
  start(title: string): Promise<boolean>
  stop(): Promise<void>
}

// Absent in tests and on platforms without the native module: then the helpers do nothing.
const native = requireOptionalNativeModule<WalletHandoffNative>('WalletHandoff')

let title = 'Waiting for your wallet'

/** The notification text shown while the wallet is open; set from the app's language. */
export function setWalletHandoffTitle(next: string) {
  title = next
}

export async function startWalletHandoff(): Promise<boolean> {
  try {
    return (await native?.start(title)) ?? false
  } catch {
    return false
  }
}

export async function stopWalletHandoff(): Promise<void> {
  try {
    await native?.stop()
  } catch {
    // Already stopped.
  }
}

/** Runs one wallet interaction with the handoff service up, and always stops it afterwards. */
export async function withWalletHandoff<T>(run: () => Promise<T>): Promise<T> {
  await startWalletHandoff()
  try {
    return await run()
  } finally {
    await stopWalletHandoff()
  }
}
