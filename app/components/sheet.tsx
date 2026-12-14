import { X } from 'lucide-react-native'
import { PropsWithChildren } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { layout, makeStyles, radius, space, TOUCH, type, useTheme } from '@/constants/theme'

/** Bottom sheet (radius 24) over a scrim. Tapping the scrim or the close button dismisses it. */
export function Sheet({
  visible,
  onClose,
  title,
  closeLabel,
  children,
  testID,
}: PropsWithChildren<{ visible: boolean; onClose: () => void; title: string; closeLabel: string; testID?: string }>) {
  const styles = useStyles()
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <View style={styles.root}>
        <Pressable accessibilityLabel={closeLabel} onPress={onClose} style={styles.scrim} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.xl }]} testID={testID}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Pressable accessibilityLabel={closeLabel} accessibilityRole="button" hitSlop={8} onPress={onClose} style={styles.close} testID={testID ? `${testID}-close` : undefined}>
              <X color={c.ink} size={24} strokeWidth={2} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const useStyles = makeStyles((c) => ({
  body: { gap: space.md },
  close: { alignItems: 'center', height: TOUCH, justifyContent: 'center', width: TOUCH },
  handle: { alignSelf: 'center', backgroundColor: c.hairline, borderRadius: radius.pill, height: 4, marginBottom: space.sm, width: 40 },
  header: { alignItems: 'center', flexDirection: 'row', gap: space.sm, justifyContent: 'space-between' },
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...{ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }, backgroundColor: c.scrim },
  sheet: {
    backgroundColor: c.card,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    gap: space.md,
    maxHeight: '85%',
    paddingHorizontal: layout.margin,
    paddingTop: space.md,
  },
  title: { ...type.title, color: c.ink, flex: 1 },
}))
