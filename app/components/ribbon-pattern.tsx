import { StyleSheet } from 'react-native'
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg'
import { useTheme } from '@/constants/theme'

/**
 * The faint 48 px ribbon texture from the brand kit (pattern/ribbon-tile*.svg). Only behind the
 * Witness QR frame and on the Receipt. Fills its parent; draw it first so content sits on top.
 */
export function RibbonPattern({ onDeep = false }: { onDeep?: boolean }) {
  const { c } = useTheme()
  const fill = onDeep ? c.ribbonDeep : c.ribbon
  return (
    <Svg accessible={false} height="100%" pointerEvents="none" style={StyleSheet.absoluteFill} testID="ribbon-pattern" width="100%">
      <Defs>
        <Pattern height={48} id="ribbon" patternUnits="userSpaceOnUse" width={48} x={0} y={0}>
          <Path d="M8 14 V26 L16 20 L24 26 V14" fill={fill} />
          <Path d="M32 38 V50 L40 44 L48 50 V38" fill={fill} />
        </Pattern>
      </Defs>
      <Rect fill="url(#ribbon)" height="100%" width="100%" x={0} y={0} />
    </Svg>
  )
}
