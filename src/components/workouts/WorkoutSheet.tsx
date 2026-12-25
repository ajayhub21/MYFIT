import { useState } from 'react'
import { weekdays } from '../../lib/dates'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { routineSlice } from '../../state/slices'
import type { Workout, WorkoutKind } from '../../state/types'
import { Button } from '../ui/Button'
import { TextArea, TextField } from '../ui/Field'
import { Segmented } from '../ui/Segmented'
import { Sheet } from '../ui/Sheet'
import styles from './List.module.css'

const { addWorkout, assignDay, editWorkout } = routineSlice.actions

const kinds: { value: WorkoutKind; label: string }[] = [
  { value: 'training', label: 'Training' },
  { value: 'recovery', label: 'Recovery' },
]

/** Name, kind, weekdays and notes of a workout. Also creates new ones. */
export function WorkoutSheet({ workout, isNew, onClose }: { workout: Workout; isNew?: boolean; onClose: () => void }) {
  const week = useApp((data) => data.routine.week)
  const workouts = useApp((data) => data.routine.workouts)
  const { changeRoutine } = useActions()
  const [draft, setDraft] = useState(workout)
  const [days, setDays] = useState(() => weekdays.map((_, i) => week[i] === workout.id))
  const taken = weekdays.flatMap((day, i) => {
    const other = days[i] && week[i] !== workout.id && workouts.find(({ id }) => id === week[i])
    return other ? [`${other.name} moves off ${day}`] : []
  })

  const save = () => {
    const { name, kind, notes } = { ...draft, name: draft.name.trim(), notes: draft.notes.trim() }
    changeRoutine(isNew ? `${name} added` : `${name} saved`, (dispatch) => {
      dispatch(isNew ? addWorkout({ ...draft, name, notes }) : editWorkout({ id: workout.id, changes: { name, kind, notes } }))
      days.forEach((on, weekday) => {
        if (on !== (week[weekday] === workout.id)) dispatch(assignDay({ weekday, workout: on ? workout.id : null }))
      })
    })
  }

  return (
    <Sheet
      title={isNew ? 'New workout' : 'Edit workout'}
      size="sm"
      onClose={onClose}
      footer={(close) => (
        <Button
          size="lg"
          disabled={!draft.name.trim()}
          onClick={() => {
            save()
            close()
          }}
        >
          Save
        </Button>
      )}
    >
      <div className={styles.form}>
        <TextField label="Name" maxLength={60} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        <div>
          <p className={styles.label} id="workout-days">
            Every week on
          </p>
          <div className={styles.days} role="group" aria-labelledby="workout-days">
            {weekdays.map((day, i) => (
              <button key={day} type="button" aria-pressed={days[i]} aria-label={day} onClick={() => setDays(days.map((on, at) => (at === i ? !on : on)))}>
                {day.slice(0, 1)}
              </button>
            ))}
          </div>
          {taken.length > 0 && (
            <p className={styles.hint} style={{ marginTop: 'var(--space-2)' }}>
              {taken.join('. ')}. It stays in your workouts.
            </p>
          )}
        </div>
        <Segmented label="Kind" options={kinds} value={draft.kind} onChange={(kind) => setDraft({ ...draft, kind })} />
        <TextArea label="Notes" rows={3} maxLength={1000} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
      </div>
    </Sheet>
  )
}
