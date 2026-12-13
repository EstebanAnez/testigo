import { useRouter } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { appStyles } from '@/constants/app-styles'

export default function HomeScreen() {
  const router = useRouter()

  return (
    <SafeAreaView style={[appStyles.screen, { justifyContent: 'center' }]}>
      <View style={[appStyles.stack, { alignItems: 'center' }]}>
        {/* Hidden dev menu: hold the title for 3 seconds. Temporary; removed with app/dev.tsx. */}
        <Pressable delayLongPress={3000} onLongPress={() => router.push('/dev')} testID="home-title">
          <Text style={[appStyles.title, { fontSize: 32 }]}>Testigo</Text>
        </Pressable>
        <Text>The witness for person to person dollar deals.</Text>
        <Text style={{ fontSize: 12 }}>Devnet preview</Text>
      </View>
    </SafeAreaView>
  )
}
