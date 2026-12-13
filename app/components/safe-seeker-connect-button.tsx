import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { ComponentProps, useState } from 'react'
import { View } from 'react-native'

type Props = ComponentProps<typeof SeekerConnectButton>

/**
 * SeekerConnectButton is a native Jetpack Compose view. On a screen pushed onto the stack, React
 * Native can measure it before the screen is attached to a window, which crashes with
 * "Cannot locate windowRecomposer". Mount it only after its container has laid out (and is
 * therefore attached), keeping the space reserved so the layout does not jump.
 */
export function SafeSeekerConnectButton(props: Props) {
  const [ready, setReady] = useState(false)
  return (
    <View
      onLayout={() => requestAnimationFrame(() => setReady(true))}
      style={{ height: 56, justifyContent: 'center' }}
    >
      {ready ? <SeekerConnectButton {...props} /> : null}
    </View>
  )
}
