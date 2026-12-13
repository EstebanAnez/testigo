// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Plain Node scripts from the template.
    files: ['scripts/**/*.js'],
    languageOptions: { globals: { __dirname: 'readonly', process: 'readonly', require: 'readonly' } },
  },
])
