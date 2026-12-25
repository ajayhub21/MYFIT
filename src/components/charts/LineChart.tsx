import { type ReactNode, useRef } from 'react'
import { useSize } from '../../hooks/useSize'
import { type DateKey, daysBetween, formatDate } from '../../lib/dates'
import styles from './Chart.module.css'
import { dateTicks, niceTicks, valueRange } from './scale'
import { usePoints } from './usePoints'

export interface ChartPoint {
  date: DateKey
  value: number
  /** Second line of the tooltip. */
  detail?: ReactNode
}

interface LineChartProps {
  /** What the chart shows, for screen readers. */
  label: string
  /** Oldest first, one per day. */
  points: readonly ChartPoint[]
  format: (value: number) => string
  /** Dashed line to aim for. */
  target?: { value: number; label: string }
}

const TOP = 26
const BOTTOM = 28
const LEFT = 34

/** One line over time. Touch, hover or use the arrow keys to read any point. */
export function LineChart({ label, points, format, target }: LineChartProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(boxRef)
  const right = Math.max(width - 14, LEFT + 1)
  const base = Math.max(height - BOTTOM, TOP + 1)

  const [from, to] = [points[0].date, points.at(-1)!.date]
  const span = Math.max(daysBetween(from, to), 1)
  const ticks = niceTicks(...valueRange([...points.map(({ value }) => value), ...(target ? [target.value] : [])]))
  const [low, high] = [ticks[0], ticks.at(-1)!]
  // A single point sits at the end, where the next ones will follow.
  const x = (date: DateKey) => (points.length === 1 ? right : LEFT + (daysBetween(from, date) / span) * (right - LEFT))
  const y = (value: number) => base - ((value - low) / (high - low || 1)) * (base - TOP)

  const spots = points.map(({ date, value }) => ({ x: x(date), y: y(value) }))
  const { active, handlers } = usePoints(spots.map((spot) => spot.x))
  const line = spots.map((spot, i) => `${i ? 'L' : 'M'}${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`).join('')
  const last = spots.at(-1)!
  const shown = active === null ? null : points[active]
  // Dots on every weigh-in help while there are few of them. Later they would only be noise.
  const dotted = points.length <= Math.max(width / 26, 2)
  const targetY = target && y(target.value)
  const crowded = targetY !== undefined && Math.abs(targetY - last.y) < 30

  return (
    <div ref={boxRef} className={styles.chart} role="group" aria-label={label} aria-roledescription="chart" tabIndex={0} {...handlers}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={right} y1={y(tick)} y2={y(tick)} className={styles.grid} />
              <text x={0} y={y(tick)} dy="0.35em" className={styles.axis}>
                {tick}
              </text>
            </g>
          ))}
          {(points.length === 1 ? [from] : dateTicks(from, to, width < 420 ? 3 : 5)).map((date, i, all) => (
            <text key={date} x={x(date)} y={height - 6} textAnchor={i === all.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'} className={styles.axis}>
              {formatDate(date, 'dayShort')}
            </text>
          ))}
          {target && targetY !== undefined && (
            <>
              <line x1={LEFT} x2={right} y1={targetY} y2={targetY} className={styles.target} />
              <text x={LEFT + 6} y={targetY - 8} className={styles.targetLabel}>
                {target.label}
              </text>
            </>
          )}
          {points.length > 1 && (
            <>
              <path d={`${line}L${last.x.toFixed(1)} ${base}L${spots[0].x.toFixed(1)} ${base}Z`} className={styles.wash} />
              <path d={line} className={styles.line} />
            </>
          )}
          {shown && <line x1={spots[active!].x} x2={spots[active!].x} y1={TOP - 8} y2={base} className={styles.crosshair} />}
          {spots.map((spot, i) => (dotted || i === spots.length - 1 || i === active) && <circle key={points[i].date} cx={spot.x} cy={spot.y} r={i === active ? 6 : i === spots.length - 1 ? 5 : 4} className={styles.dot} />)}
          {!shown && (
            <text x={last.x} y={crowded && last.y >= targetY! ? last.y + 22 : last.y - 13} textAnchor="end" className={styles.endLabel}>
              {format(points.at(-1)!.value)}
            </text>
          )}
        </svg>
      )}
      {shown && (
        <p className={styles.tip} style={{ left: `clamp(76px, ${spots[active!].x}px, calc(100% - 76px))` }}>
          <strong>{format(shown.value)}</strong>
          {shown.detail && <span>{shown.detail}</span>}
          <span>{formatDate(shown.date, 'full')}</span>
        </p>
      )}
      <span className="visually-hidden" aria-live="polite">
        {shown && `${formatDate(shown.date, 'full')}: ${format(shown.value)}`}
      </span>
    </div>
  )
}
