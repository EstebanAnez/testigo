import { Tabs } from 'expo-router/js-tabs'
import { Text, type ColorValue } from 'react-native'
import { colors } from '@/constants/theme'
import { usePreferences } from '@/features/preferences/preferences-provider'

function TabGlyph({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ color, fontSize: 20, fontWeight: '800' }}>{glyph}</Text>
}

export default function TabsLayout() {
  const { t } = usePreferences()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 14, fontWeight: '700' },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: 64 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarButtonTestID: 'tab-today',
          tabBarIcon: ({ color }) => <TabGlyph color={color} glyph="$" />,
          title: t('tab.today'),
        }}
      />
      <Tabs.Screen
        name="check"
        options={{
          tabBarButtonTestID: 'tab-check',
          tabBarIcon: ({ color }) => <TabGlyph color={color} glyph="✓" />,
          title: t('tab.check'),
        }}
      />
      <Tabs.Screen
        name="witness"
        options={{
          tabBarButtonTestID: 'tab-witness',
          tabBarIcon: ({ color }) => <TabGlyph color={color} glyph="◎" />,
          title: t('tab.witness'),
        }}
      />
    </Tabs>
  )
}
