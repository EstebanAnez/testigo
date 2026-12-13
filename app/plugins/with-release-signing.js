// Signs release builds with the key in ~/.testigo-keys/keystore.properties when that file exists.
// The keystore and its passwords never enter the repo; without the file, release builds keep the
// template's debug signing so `expo run:android --variant release` still works on other machines.
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// testigo-release-signing'

const SIGNING_CONFIG = `
        release {
            ${MARKER}
            def keysFile = new File(System.getProperty("user.home"), ".testigo-keys/keystore.properties")
            if (keysFile.exists()) {
                def keys = new Properties()
                keysFile.withInputStream { keys.load(it) }
                storeFile file(keys.getProperty("TESTIGO_UPLOAD_STORE_FILE"))
                storePassword keys.getProperty("TESTIGO_UPLOAD_STORE_PASSWORD")
                keyAlias keys.getProperty("TESTIGO_UPLOAD_KEY_ALIAS")
                keyPassword keys.getProperty("TESTIGO_UPLOAD_KEY_PASSWORD")
            }
        }`

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    let contents = gradleConfig.modResults.contents
    if (contents.includes(MARKER)) return gradleConfig

    contents = contents.replace(/signingConfigs \{\n/, (match) => `${match}${SIGNING_CONFIG.slice(1)}\n`)
    contents = contents.replace(
      /(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/,
      `$1signingConfig new File(System.getProperty("user.home"), ".testigo-keys/keystore.properties").exists() ? signingConfigs.release : signingConfigs.debug`,
    )
    gradleConfig.modResults.contents = contents
    return gradleConfig
  })
}
