import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { PreferencesProvider, usePreferences } from '@/features/preferences/preferences-provider'

function RootStack() {
  const { t } = usePreferences()
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="witness" options={{ title: t('witness.title') }} />
      <Stack.Screen name="dev" options={{ title: 'Developer checks' }} />
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <AppProviders>
      <PreferencesProvider>
        <RootStack />
      </PreferencesProvider>
      <StatusBar style="dark" />
    </AppProviders>
  )
}
