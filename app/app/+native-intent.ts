/**
 * expo-sharing opens the app at `<scheme>://expo-sharing` when text is shared into it
 * from Android's share sheet. Send that to the Check a deal tab, which reads the text
 * with useIncomingShare().
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes('expo-sharing')) return '/check?shared=1'
    return path
  } catch {
    return '/'
  }
}
