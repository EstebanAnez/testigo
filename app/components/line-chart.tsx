import { useState } from 'react'
import { LayoutChangeEvent, View } from 'react-native'
import { makeStyles } from '@/constants/theme'

export interface ChartSegment {
  left: number
  top: number
  width: number
  angle: number
}

/**
 * Line segments for a price series drawn with plain Views (no SVG library).
 * Each segment is a thin bar centered between two points and rotated by `angle` radians.
 */
export function chartSegments(values: readonly number[], width: number, height: number, min: number, max: number) {
  if (values.length < 2 || width <= 0 || height <= 0) return []
  const span = max - min || 1
  const x = (index: number) => (index / (values.length - 1)) * width
  const y = (value: number) => height - ((value - min) / span) * height
  const segments: ChartSegment[] = []
  for (let index = 1; index < values.length; index++) {
    const x1 = x(index - 1)
    const y1 = y(values[index - 1]!)
    const x2 = x(index)
    const y2 = y(values[index]!)
    const length = Math.hypot(x2 - x1, y2 - y1)
    segments.push({
      angle: Math.atan2(y2 - y1, x2 - x1),
      left: (x1 + x2) / 2 - length / 2,
      top: (y1 + y2) / 2,
      width: length,
    })
  }
  return segments
}

const STROKE = 2.5

export function LineChart({
  values,
  height = 140,
  band,
  accessibilityLabel,
}: {
  values: readonly number[]
  height?: number
  /** Optional horizontal band (e.g. today's fair range) drawn behind the line. */
  band?: { low: number; high: number } | null
  accessibilityLabel: string
}) {
  const styles = useStyles()
  const [width, setWidth] = useState(0)
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)

  const all = band ? [...values, band.low, band.high] : [...values]
  const rawMin = Math.min(...all)
  const rawMax = Math.max(...all)
  const pad = (rawMax - rawMin) * 0.08 || rawMax * 0.01
  const min = rawMin - pad
  const max = rawMax + pad
  const scaleY = (value: number) => height - ((value - min) / (max - min)) * height

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessible
      onLayout={onLayout}
      style={[styles.box, { height }]}
      testID="history-chart"
    >
      {band && width > 0 ? (
        <View
          style={[
            styles.band,
            { height: Math.max(2, scaleY(band.low) - scaleY(band.high)), top: scaleY(band.high), width },
          ]}
        />
      ) : null}
      {chartSegments(values, width, height, min, max).map((segment, index) => (
        <View
          key={index}
          style={[
            styles.segment,
            {
              left: segment.left,
              top: segment.top - STROKE / 2,
              transform: [{ rotate: `${segment.angle}rad` }],
              width: segment.width + 1,
            },
          ]}
        />
      ))}
    </View>
  )
}

const useStyles = makeStyles((c) => ({
  band: { backgroundColor: c.brandTint, left: 0, position: 'absolute' },
  box: { overflow: 'hidden', width: '100%' },
  segment: { backgroundColor: c.brand, borderRadius: STROKE, height: STROKE, position: 'absolute' },
}))
