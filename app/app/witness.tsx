import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet, Text } from 'react-native'
import { Banner, Card, PrimaryButton } from '@/components/ui'
import { colors, font, space } from '@/constants/theme'
import { usePreferences } from '@/features/preferences/preferences-provider'

export default function WitnessPlaceholder() {
  const router = useRouter()
  const { t } = usePreferences()
  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Card testID="witness-placeholder">
        <Text style={styles.title}>{t('witness.title')}</Text>
        <Text style={styles.body}>{t('witness.body')}</Text>
        <Banner tone="warning">{t('witness.notYet')}</Banner>
      </Card>
      <PrimaryButton label={t('witness.back')} onPress={() => router.back()} testID="witness-back" />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: { ...font.body, color: colors.text },
  content: { gap: space.lg, padding: space.lg },
  screen: { backgroundColor: colors.bg, flex: 1 },
  title: { ...font.title, color: colors.text },
})
