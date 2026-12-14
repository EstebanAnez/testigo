import { Tabs } from 'expo-router/js-tabs'
import { Banknote, MessageSquareText, QrCode } from 'lucide-react-native'
import { fonts, useTheme } from '@/constants/theme'
import { usePreferences } from '@/features/preferences/preferences-provider'

export default function TabsLayout() {
  const { t } = usePreferences()
  const { c } = useTheme()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.paper },
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.inkMuted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 13 },
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.hairline, minHeight: 64 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarButtonTestID: 'tab-today',
          tabBarIcon: ({ color }) => <Banknote color={color} size={24} strokeWidth={2} />,
          title: t('tab.today'),
        }}
      />
      <Tabs.Screen
        name="check"
        options={{
          tabBarButtonTestID: 'tab-check',
          tabBarIcon: ({ color }) => <MessageSquareText color={color} size={24} strokeWidth={2} />,
          title: t('tab.check'),
        }}
      />
      <Tabs.Screen
        name="witness"
        options={{
          tabBarButtonTestID: 'tab-witness',
          tabBarIcon: ({ color }) => <QrCode color={color} size={24} strokeWidth={2} />,
          title: t('tab.witness'),
        }}
      />
    </Tabs>
  )
}
