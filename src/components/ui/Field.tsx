import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, useId } from 'react'
import { cx } from '../../lib/cx'
import styles from './Field.module.css'

interface Labelled {
  label: string
  hint?: ReactNode
  className?: string
}

function Wrap({ id, label, hint, className, children }: Labelled & { id: string; children: ReactNode }) {
  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  )
}

export function TextField({ label, hint, className, ...input }: Labelled & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <Wrap {...{ id, label, hint, className }}>
      <input id={id} type="text" className={styles.input} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
    </Wrap>
  )
}

export function TextArea({ label, hint, className, ...input }: Labelled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <Wrap {...{ id, label, hint, className }}>
      <textarea id={id} rows={3} className={styles.input} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
    </Wrap>
  )
}

export function Select({ label, hint, className, children, ...input }: Labelled & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Wrap {...{ id, label, hint, className }}>
      <select id={id} className={styles.input} aria-describedby={hint ? `${id}-hint` : undefined} {...input}>
        {children}
      </select>
    </Wrap>
  )
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId()
  return (
    <div className={styles.switchRow}>
      <label htmlFor={id}>
        {label}
        {hint && <small id={`${id}-hint`}>{hint}</small>}
      </label>
      <input id={id} type="checkbox" role="switch" className={styles.switch} aria-describedby={hint ? `${id}-hint` : undefined} checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </div>
  )
}
