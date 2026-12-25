import { useEffect, useRef } from 'react'
import { cx } from '../../lib/cx'
import { describeSet, nameSet, unitNames } from '../../state/describe'
import { useAppDispatch } from '../../state/hooks'
import { weightStep } from '../../state/session'
import { trainingSlice } from '../../state/slices'
import type { LoggedExercise, SetKind } from '../../state/types'
import { Icon } from '../ui/Icon'
import { Stepper } from '../ui/Stepper'
import styles from './SetList.module.css'

const { addSet, editSet, removeSet } = trainingSlice.actions

interface SetListProps {
  exercise: LoggedExercise
  /** The set with the large controls, or -1. */
  active: number
  /** null goes back to the first set that is still to do. */
  onChoose: (index: number | null) => void
}

/** The sets of one exercise. The current one has large controls; the others are single lines to tap. */
export function SetList({ exercise, active, onChoose }: SetListProps) {
  const dispatch = useAppDispatch()
  const { sets, unit, id } = exercise
  const listRef = useRef<HTMLOListElement>(null)
  const seen = useRef(active)

  // The next set comes into view above the rest timer, without scrolling by hand.
  useEffect(() => {
    if (seen.current === active) return
    seen.current = active
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    listRef.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'instant' : 'smooth' })
  }, [active])

  const change = (set: number, changes: Parameters<typeof editSet>[0]['changes']) => dispatch(editSet({ exercise: id, set, changes }))

  const add = (kind: SetKind) => {
    onChoose(null)
    dispatch(addSet({ exercise: id, kind }))
  }

  return (
    <section aria-label="Sets">
      <ol ref={listRef} className={styles.sets}>
        {sets.map((set, i) => {
          const name = nameSet(exercise, i)
          if (i !== active)
            return (
              <li key={i}>
                <button type="button" className={cx(styles.line, set.done && styles.done)} onClick={() => onChoose(i)} aria-label={`${name}: ${describeSet(set, unit)}${set.done ? ', done' : ''}. Change`}>
                  <span className={styles.check}>{set.done && <Icon name="check" size={16} strokeWidth={2.6} />}</span>
                  <span>{name}</span>
                  <strong>{describeSet(set, unit)}</strong>
                </button>
              </li>
            )
          return (
            <li key={i} className={styles.active} aria-current="step">
              <header>
                <h3>{name}</h3>
                {set.done && (
                  <button
                    type="button"
                    className={styles.quiet}
                    onClick={() => {
                      onChoose(null)
                      change(i, { done: false })
                    }}
                  >
                    Not done yet
                  </button>
                )}
                {sets.length > 1 && (
                  <button
                    type="button"
                    className={styles.quiet}
                    onClick={() => {
                      onChoose(null)
                      dispatch(removeSet({ exercise: id, set: i }))
                    }}
                  >
                    Remove
                  </button>
                )}
              </header>
              {unit === 'reps' && (
                <Stepper label="Weight" hideLabel unit="kg" size="lg" value={set.weight} step={weightStep} max={1000} start={10} onChange={(weight) => change(i, { weight })} onClear={() => change(i, { weight: null })} />
              )}
              <Stepper
                label={`${unit === 'reps' ? 'Reps' : unit === 'seconds' ? 'Seconds' : 'Minutes'}${exercise.perSide ? ' on each side' : ''}`}
                hideLabel
                unit={`${unitNames[unit]}${exercise.perSide ? ' each side' : ''}`}
                size="lg"
                value={set.amount}
                step={unit === 'seconds' ? 5 : 1}
                max={999}
                start={exercise.min}
                onChange={(amount) => change(i, { amount })}
              />
            </li>
          )
        })}
      </ol>
      <div className={styles.add}>
        <button type="button" onClick={() => add('work')}>
          <Icon name="plus" size={16} /> Set
        </button>
        {unit === 'reps' && (
          <>
            <button type="button" onClick={() => add('drop')}>
              <Icon name="plus" size={16} /> Drop set
            </button>
            <button type="button" onClick={() => add('warmup')}>
              <Icon name="plus" size={16} /> Warm-up
            </button>
          </>
        )}
      </div>
    </section>
  )
}
