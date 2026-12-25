import { type KeyboardEvent, useEffect, useEffectEvent, useId, useState } from 'react'
import { cx } from '../../lib/cx'
import { parseNumber } from '../../lib/format'
import { Icon } from './Icon'
import styles from './Stepper.module.css'

interface StepperProps {
  label: string
  /** null shows an empty field. */
  value: number | null
  onChange: (value: number) => void
  /** Makes the field clearable. */
  onClear?: () => void
  step?: number | ((value: number) => number)
  min?: number
  max?: number
  /** Where the buttons start from when the field is empty. */
  start?: number
  unit?: string
  size?: 'md' | 'lg'
  hideLabel?: boolean
  className?: string
}

const tidy = (value: number) => Math.round(value * 100) / 100

/** Number field with large − and + buttons. Hold a button down to keep counting. */
export function Stepper({ label, value, onChange, onClear, step = 1, min = 0, max = 9999, start, unit, size = 'md', hideLabel, className }: StepperProps) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [held, setHeld] = useState<1 | -1 | null>(null)

  const nudge = (direction: 1 | -1) => {
    setDraft(null)
    if (value === null) {
      onChange(start ?? Math.max(min, 1))
      return
    }
    const size = typeof step === 'function' ? step(direction === 1 ? value : value - 0.01) : step
    onChange(tidy(Math.min(max, Math.max(min, value + direction * size))))
  }

  const repeat = useEffectEvent((direction: 1 | -1) => nudge(direction))
  useEffect(() => {
    if (!held) return
    let timer = setTimeout(function again() {
      repeat(held)
      timer = setTimeout(again, 90)
    }, 420)
    const stop = () => setHeld(null)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [held])

  const onType = (text: string) => {
    setDraft(text)
    const number = parseNumber(text)
    if (number !== null && number >= min && number <= max) onChange(tidy(number))
    else if (!text.trim()) onClear?.()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      nudge(event.key === 'ArrowUp' ? 1 : -1)
    }
  }

  const button = (direction: 1 | -1) => (
    <button
      type="button"
      className={styles.button}
      tabIndex={-1}
      aria-label={`${direction === 1 ? 'More' : 'Less'}: ${label}`}
      disabled={value !== null && (direction === 1 ? value >= max : value <= min)}
      onClick={() => nudge(direction)}
      onPointerDown={(event) => event.button === 0 && setHeld(direction)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Icon name={direction === 1 ? 'plus' : 'minus'} size={size === 'lg' ? 24 : 18} />
    </button>
  )

  return (
    <div className={cx(styles.stepper, styles[size], className)}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : styles.label}>
        {label}
      </label>
      <div className={styles.controls}>
        {button(-1)}
        <span className={styles.value}>
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            role="spinbutton"
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value ?? undefined}
            aria-valuetext={value === null ? 'Not set' : `${value}${unit ? ` ${unit}` : ''}`}
            size={Math.max(String(draft ?? value ?? '–').length, 1)}
            placeholder="–"
            value={draft ?? (value === null ? '' : String(value))}
            onChange={(event) => onType(event.target.value)}
            onFocus={(event) => event.target.select()}
            onBlur={() => setDraft(null)}
            onKeyDown={onKeyDown}
          />
          {unit && (
            <span className={styles.unit} aria-hidden="true">
              {unit}
            </span>
          )}
        </span>
        {button(1)}
      </div>
    </div>
  )
}
