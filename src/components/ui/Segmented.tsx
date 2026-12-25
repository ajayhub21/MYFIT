import { useId } from 'react'
import { cx } from '../../lib/cx'
import styles from './Segmented.module.css'

interface SegmentedProps<T extends string> {
  label: string
  options: readonly { value: T; label: string }[]
  /** null while nothing is chosen. */
  value: T | null
  onChange: (value: T) => void
  hideLabel?: boolean
  className?: string
}

/** One choice out of a few, side by side. Real radio buttons underneath. */
export function Segmented<T extends string>({ label, options, value, onChange, hideLabel, className }: SegmentedProps<T>) {
  const name = useId()
  return (
    <fieldset className={cx(styles.group, className)}>
      <legend className={hideLabel ? 'visually-hidden' : styles.label}>{label}</legend>
      <div className={styles.track}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
