import { fileURLToPath } from 'node:url'
import { presets, reactNative } from 'vitest-native'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    reactNative({
      // Mobile Wallet Adapter is Android-only, so tests resolve the Android variant of native modules.
      platform: 'android',
      // Mocks for the native modules these libraries expect to find at runtime.
      presets: [presets.asyncStorage(), presets.gestureHandler(), presets.reanimated(), presets.safeAreaContext()],
    }),
  ],
  resolve: {
    // Mirrors the `@/*` path alias from tsconfig.json.
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    coverage: {
      exclude: ['**/*.config.*', '**/*.test.*', 'android/**', 'app.json', 'dist/**', 'index.js', 'test/**'],
      include: ['app/**', 'components/**', 'constants/**', 'features/**', 'utils/**'],
      provider: 'v8',
      reporter: ['text', 'lcov'],
    },
    // reset-project.test.ts copies the project with symlinks, which Windows refuses without Developer Mode.
    // Testigo has diverged from the template, so the reset script is not used.
    exclude: ['**/node_modules/**', 'scripts/reset-project.test.ts'],
    include: ['**/*.test.{ts,tsx}'],
  },
})
