import { type ReactNode, useRef } from 'react'
import { useSize } from '../../hooks/useSize'
import styles from './Chart.module.css'
import { niceTicks } from './scale'
import { usePoints } from './usePoints'

export interface Bar {
  key: string
  value: number
  /** Under the axis. Only some are drawn when space is short. */
  tick: string
  /** Tooltip. */
  title: string
  detail?: ReactNode
}

const TOP = 22
const BOTTOM = 28
const LEFT = 22

/** Thin bars from a flat baseline. The last one carries its number. */
export function BarChart({ label, bars, max }: { label: string; bars: readonly Bar[]; max: number }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(boxRef)
  const base = Math.max(height - BOTTOM, TOP + 1)
  const ticks = niceTicks(0, Math.max(max, ...bars.map(({ value }) => value), 1), 3)
  const top = ticks.at(-1)!
  const slot = Math.max(width - LEFT, 1) / bars.length
  const thick = Math.min(24, slot * 0.62)
  const centre = (i: number) => LEFT + slot * (i + 0.5)
  const y = (value: number) => base - (value / top) * (base - TOP)
  const { active, handlers } = usePoints(bars.map((_, i) => centre(i)))
  const shown = active === null ? null : bars[active]
  const every = Math.max(1, Math.ceil(58 / slot))

  return (
    <div ref={boxRef} className={`${styles.chart} ${styles.low}`} role="group" aria-label={label} aria-roledescription="chart" tabIndex={0} {...handlers}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} className={styles.grid} />
              <text x={0} y={y(tick)} dy="0.35em" className={styles.axis}>
                {tick}
              </text>
            </g>
          ))}
          {bars.map((bar, i) => {
            const [left, rise] = [centre(i) - thick / 2, base - y(bar.value)]
            const round = Math.min(4, thick / 2, rise)
            return (
              <g key={bar.key}>
                {bar.value > 0 && (
                  <path
                    d={`M${left} ${base}v${-(rise - round)}q0 ${-round} ${round} ${-round}h${thick - 2 * round}q${round} 0 ${round} ${round}v${rise - round}Z`}
                    className={styles.bar}
                    data-dim={(active !== null && active !== i) || undefined}
                  />
                )}
                {(bars.length - 1 - i) % every === 0 && (
                  <text x={i === bars.length - 1 ? width : centre(i)} y={height - 6} textAnchor={i === bars.length - 1 ? 'end' : 'middle'} className={styles.axis}>
                    {bar.tick}
                  </text>
                )}
              </g>
            )
          })}
          {!shown && bars.at(-1)!.value > 0 && (
            <text x={centre(bars.length - 1)} y={y(bars.at(-1)!.value) - 7} textAnchor="middle" className={styles.endLabel}>
              {bars.at(-1)!.value}
            </text>
          )}
        </svg>
      )}
      {shown && (
        <p className={styles.tip} style={{ left: `clamp(76px, ${centre(active!)}px, calc(100% - 76px))` }}>
          <strong>{shown.title}</strong>
          {shown.detail && <span>{shown.detail}</span>}
        </p>
      )}
      <span className="visually-hidden" aria-live="polite">
        {shown && shown.title}
      </span>
    </div>
  )
}
