/**
 * High-contrast light theme. Text colors meet WCAG AA (4.5:1) on `bg` and `surface`;
 * verdict colors are used with white text on a solid fill.
 */
export const colors = {
  bg: '#f4f5f7',
  surface: '#ffffff',
  border: '#c9ced6',
  text: '#0b0d12',
  textMuted: '#454b57',
  primary: '#0a4bd6',
  primaryPressed: '#083aa8',
  onPrimary: '#ffffff',
  link: '#0a4bd6',
  fair: '#0e6b36',
  fairSoft: '#e3f3e9',
  expensive: '#8a4b00',
  expensiveSoft: '#fdf0dc',
  danger: '#b3261e',
  dangerSoft: '#fde7e5',
  neutral: '#3d4452',
  neutralSoft: '#e9ebef',
  chartLine: '#0a4bd6',
  chartBand: '#d8e3fb',
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 }

/** Minimum touch target (Android guidance: 48 dp). */
export const TOUCH = 48

export const font = {
  hero: { fontSize: 44, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 24, fontWeight: '800' as const },
  heading: { fontSize: 18, fontWeight: '700' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  bodyStrong: { fontSize: 16, fontWeight: '700' as const },
  small: { fontSize: 14, fontWeight: '400' as const },
  label: { fontSize: 13, fontWeight: '700' as const, letterSpacing: 0.4, textTransform: 'uppercase' as const },
}
