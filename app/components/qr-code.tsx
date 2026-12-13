import encodeQr from 'qr'
import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'

/**
 * QR code drawn with plain Views (one View per run of same-colored modules), so no native SVG module
 * is needed. Black on white with a quiet zone, which every wallet scanner reads.
 */
export function QrCode({ value, size, testID }: { value: string; size: number; testID?: string }) {
  const rows = useMemo(() => {
    const matrix = encodeQr(value, 'raw', { border: 3, ecc: 'medium' })
    return matrix.map((row) => {
      const runs: { dark: boolean; length: number }[] = []
      for (const cell of row) {
        const dark = cell === true
        const last = runs[runs.length - 1]
        if (last && last.dark === dark) last.length += 1
        else runs.push({ dark, length: 1 })
      }
      return runs
    })
  }, [value])
  const cell = Math.max(1, Math.floor(size / rows.length))
  return (
    <View
      accessibilityLabel="Solana Pay QR code"
      accessible
      style={[styles.box, { height: cell * rows.length, width: cell * rows.length }]}
      testID={testID}
    >
      {rows.map((runs, rowIndex) => (
        <View key={rowIndex} style={[styles.row, { height: cell }]}>
          {runs.map((run, runIndex) => (
            <View key={runIndex} style={{ backgroundColor: run.dark ? '#000000' : '#ffffff', width: cell * run.length }} />
          ))}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#ffffff' },
  row: { flexDirection: 'row' },
})
