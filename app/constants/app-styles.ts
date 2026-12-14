import { StyleSheet } from 'react-native'
import { palettes } from '@/constants/theme'

// Styles for the debug-only developer screen, which stays on the light palette.
const c = palettes.light

export const appStyles = StyleSheet.create({
  card: {
    backgroundColor: c.card,
    borderColor: c.hairline,
    borderRadius: 2,
    borderWidth: 1,
    elevation: 1,
    padding: 4,
  },
  screen: {
    flex: 1,
    gap: 16,
    paddingHorizontal: 8,
  },
  stack: {
    gap: 8,
  },
  textDanger: {
    color: c.danger,
  },
  textSuccess: {
    color: c.verified,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
})
