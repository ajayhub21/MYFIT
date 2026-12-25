import type { CSSProperties } from 'react'
import { cx } from '../../lib/cx'
import styles from './Meter.module.css'

/** Thin progress bar. The text beside it carries the numbers. */
export function Meter({ label, value, max, valueText, className }: { label: string; value: number; max: number; valueText?: string; className?: string }) {
  const share = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0
  return (
    <div
      className={cx(styles.meter, className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      aria-valuetext={valueText}
      style={{ '--share': share } as CSSProperties}
    />
  )
}
