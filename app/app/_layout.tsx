import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { SplashHandoff } from '@/components/splash-handoff'
import { fonts, useTheme } from '@/constants/theme'
import { JudgeProvider } from '@/features/judge/judge-provider'
import { PreferencesProvider, usePreferences } from '@/features/preferences/preferences-provider'
import { setWalletHandoffTitle } from '@/modules/wallet-handoff'

function RootStack() {
  const { t } = usePreferences()
  const { c, scheme } = useTheme()
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.paper)
  }, [c.paper])
  useEffect(() => {
    setWalletHandoffTitle(t('wallet.handoff'))
  }, [t])
  return (
    <>
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: c.paper },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: c.paper },
          headerTintColor: c.ink,
          headerTitleStyle: { color: c.ink, fontFamily: fonts.bold, fontSize: 20 },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="witness-request"
          options={{
            contentStyle: { backgroundColor: c.deep },
            headerStyle: { backgroundColor: c.deep },
            headerTintColor: c.onDeep,
            headerTitleStyle: { color: c.onDeep, fontFamily: fonts.bold, fontSize: 20 },
            title: t('witness.requestTitle'),
          }}
        />
        <Stack.Screen name="receipt" options={{ title: t('receipt.title') }} />
        <Stack.Screen name="deals" options={{ title: t('deals.title') }} />
        <Stack.Screen name="dev" options={{ title: 'Developer checks' }} />
      </Stack>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SplashHandoff />
    </>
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
    </AppProviders>
  )
}
