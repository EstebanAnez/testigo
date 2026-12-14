import { Fragment } from 'react'
import { Text, View } from 'react-native'
import { makeStyles, radius, space, type, useTheme } from '@/constants/theme'
import { addressGroups, differingGroups } from '@/utils/address-format'

/**
 * An address in mono, in groups of 4, with the first and last group bold (the parts people compare).
 * `short` shows only those two groups.
 */
export function Address({ value, short = false, onDeep = false, testID }: { value: string; short?: boolean; onDeep?: boolean; testID?: string }) {
  const styles = useStyles()
  const { c } = useTheme()
  const groups = addressGroups(value)
  const color = onDeep ? c.onDeep : c.ink
  if (short && groups.length > 2) {
    return (
      <Text accessibilityLabel={value} selectable style={[styles.mono, { color }]} testID={testID}>
        <Text style={styles.bold}>{groups[0]}</Text>…<Text style={styles.bold}>{groups[groups.length - 1]}</Text>
      </Text>
    )
  }
  return (
    <Text accessibilityLabel={value} selectable style={[styles.mono, { color }]} testID={testID}>
      {groups.map((group, index) => (
        <Fragment key={index}>
          {index > 0 ? ' ' : null}
          <Text style={index === 0 || index === groups.length - 1 ? styles.bold : undefined}>{group}</Text>
        </Fragment>
      ))}
    </Text>
  )
}

/**
 * Expected stacked over Received. Groups of the received mint that differ are highlighted in danger,
 * each side with its CoinGecko status.
 */
export function AddressCompare({
  expected,
  received,
  expectedLabel,
  receivedLabel,
  expectedNote,
  receivedNote,
}: {
  expected: string
  received: string
  expectedLabel: string
  receivedLabel: string
  expectedNote: string
  receivedNote: string
}) {
  const styles = useStyles()
  const { c } = useTheme()
  const groups = addressGroups(received)
  const differs = differingGroups(expected, received)
  return (
    <View style={styles.compare} testID="address-compare">
      <View style={styles.side}>
        <View style={styles.sideHead}>
          <Text style={styles.sideLabel}>{expectedLabel}</Text>
          <Text style={[styles.note, { color: c.verified }]}>{expectedNote}</Text>
        </View>
        <Address testID="compare-expected" value={expected} />
      </View>
      <View style={styles.side}>
        <View style={styles.sideHead}>
          <Text style={styles.sideLabel}>{receivedLabel}</Text>
          <Text style={[styles.note, { color: c.danger }]}>{receivedNote}</Text>
        </View>
        <Text accessibilityLabel={received} selectable style={[styles.mono, { color: c.ink }]} testID="compare-received">
          {groups.map((group, index) => (
            <Fragment key={index}>
              {index > 0 ? ' ' : null}
              <Text
                style={[
                  index === 0 || index === groups.length - 1 ? styles.bold : undefined,
                  differs[index] ? { backgroundColor: c.dangerBg, color: c.danger } : undefined,
                ]}
              >
                {group}
              </Text>
            </Fragment>
          ))}
        </Text>
      </View>
    </View>
  )
}

const useStyles = makeStyles((c) => ({
  bold: { fontFamily: type.addressBold.fontFamily },
  compare: { gap: space.lg },
  mono: { ...type.address },
  note: { ...type.caption },
  side: { borderColor: c.hairline, borderRadius: radius.chip, borderWidth: 1, gap: space.sm, padding: space.md },
  sideHead: { alignItems: 'baseline', flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
  sideLabel: { ...type.label, color: c.ink },
}))
