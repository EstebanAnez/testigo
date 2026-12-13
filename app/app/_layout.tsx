import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { JudgeProvider } from '@/features/judge/judge-provider'
import { PreferencesProvider, usePreferences } from '@/features/preferences/preferences-provider'

function RootStack() {
  const { t } = usePreferences()
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="witness-request" options={{ title: t('witness.requestTitle') }} />
      <Stack.Screen name="receipt" options={{ title: t('receipt.title') }} />
      <Stack.Screen name="dev" options={{ title: 'Developer checks' }} />
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <AppProviders>
      <PreferencesProvider>
        <JudgeProvider>
          <RootStack />
        </JudgeProvider>
      </PreferencesProvider>
      <StatusBar style="dark" />
    </AppProviders>
  )
}
