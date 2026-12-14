import { Linking, Text } from 'react-native'
import { type, useTheme } from '@/constants/theme'

// https://brand.coingecko.com/resources/attribution-guide: hyperlinked text attribution placed
// right above or below the data it covers. The UTM parameters are optional per the guide.
export const COINGECKO_API_URL = 'https://www.coingecko.com/en/api/?utm_source=testigo&utm_medium=referral'

/** "Data by CoinGecko API": linked, caption size, ink-muted, on every card with CoinGecko data. */
export function CoinGeckoAttribution() {
  const { c } = useTheme()
  return (
    <Text
      accessibilityRole="link"
      onPress={() => void Linking.openURL(COINGECKO_API_URL)}
      style={{ ...type.caption, color: c.inkMuted, paddingVertical: 4, textDecorationLine: 'underline' }}
    >
      Data by CoinGecko API
    </Text>
  )
}
