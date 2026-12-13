import { Linking, Text } from 'react-native'

// https://brand.coingecko.com/resources/attribution-guide: hyperlinked text attribution placed
// right above or below the data it covers. The UTM parameters are optional per the guide.
export const COINGECKO_API_URL = 'https://www.coingecko.com/en/api/?utm_source=testigo&utm_medium=referral'

export function CoinGeckoAttribution() {
  return (
    <Text
      accessibilityRole="link"
      onPress={() => void Linking.openURL(COINGECKO_API_URL)}
      style={{ color: '#1a5fb4', fontSize: 12 }}
    >
      Data by CoinGecko API
    </Text>
  )
}
