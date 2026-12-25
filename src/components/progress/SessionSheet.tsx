import { useState } from 'react'
import { formatDate, formatTime } from '../../lib/dates'
import { toast } from '../../lib/toast'
import { useApp, useAppDispatch } from '../../state/hooks'
import { weightStep } from '../../state/session'
import { trainingSlice } from '../../state/slices'
import { unitNames } from '../../state/describe'
import type { LoggedSet, Session } from '../../state/types'
import { SessionDetails } from '../session/SessionDetails'
import { nameSet } from '../session/SetList'
import { Button } from '../ui/Button'
import { TextArea } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { Stepper } from '../ui/Stepper'
import styles from './History.module.css'

const { removeSession, saveSession } = trainingSlice.actions

/** A completed workout: every set, with a way to correct a typing mistake. */
export function SessionSheet({ session, onClose }: { session: Session; onClose: () => void }) {
  const dispatch = useAppDispatch()
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const [draft, setDraft] = useState(session)
  // The row stays open after a correction, so read the workout as it is now.
  const saved = useApp((data) => data.training.history.find(({ id }) => id === session.id)) ?? session

  const changeSet = (exercise: number, set: number, changes: Partial<LoggedSet> | null) =>
    setDraft({
      ...draft,
      exercises: draft.exercises.map((entry, i) =>
        i === exercise ? { ...entry, sets: changes ? entry.sets.map((old, j) => (j === set ? { ...old, ...changes } : old)) : entry.sets.filter((_, j) => j !== set) } : entry,
      ),
    })

  return (
    <Sheet
      title={mode === 'delete' ? 'Delete this workout?' : session.name}
      onClose={onClose}
      footer={(close) =>
        mode === 'delete' ? (
          <>
            <Button variant="secondary" onClick={() => setMode('view')}>
              Keep it
            </Button>
            <Button
              onClick={() => {
                dispatch(removeSession(session.id))
                toast('Workout deleted', { label: 'Undo', run: () => dispatch(saveSession(saved)) })
                close()
              }}
            >
              Delete workout
            </Button>
          </>
        ) : mode === 'edit' ? (
          <>
            <Button variant="secondary" onClick={() => setMode('view')}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                dispatch(saveSession(draft))
                toast('Workout corrected', { label: 'Undo', run: () => dispatch(saveSession(saved)) })
                setMode('view')
              }}
            >
              Save changes
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => setMode('delete')}>
              <Icon name="trash" /> Delete
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setDraft(saved)
                setMode('edit')
              }}
            >
              <Icon name="edit" /> Correct
            </Button>
          </>
        )
      }
    >
      {mode === 'delete' ? (
        <p className={styles.quiet}>
          {session.name} from {formatDate(session.date, 'full')} disappears from your history, your calendar and your strength charts.
        </p>
      ) : mode === 'edit' ? (
        <div className={styles.edit}>
          {draft.exercises.map((exercise, i) => (
            <section key={exercise.id}>
              <h3>{exercise.name}</h3>
              {exercise.sets.map((set, j) => (
                <div key={j} className={styles.set}>
                  <span>
                    {nameSet(exercise, j)}
                    <button type="button" onClick={() => changeSet(i, j, null)}>
                      Remove
                    </button>
                  </span>
                  {exercise.unit === 'reps' && (
                    <Stepper label={`${nameSet(exercise, j)} weight`} hideLabel unit="kg" value={set.weight} step={weightStep} max={1000} start={10} onChange={(weight) => changeSet(i, j, { weight })} onClear={() => changeSet(i, j, { weight: null })} />
                  )}
                  <Stepper label={`${nameSet(exercise, j)} ${unitNames[exercise.unit]}`} hideLabel unit={unitNames[exercise.unit]} value={set.amount} max={999} step={exercise.unit === 'seconds' ? 5 : 1} onChange={(amount) => changeSet(i, j, { amount })} />
                </div>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setDraft({ ...draft, exercises: draft.exercises.map((entry, k) => (k === i ? { ...entry, sets: [...entry.sets, { ...(entry.sets.at(-1) ?? { kind: 'work', weight: null, amount: entry.min }), done: true }] } : entry)) })
                }
              >
                <Icon name="plus" size={16} /> Add a set
              </Button>
            </section>
          ))}
          <TextArea label="Note" rows={3} maxLength={2000} value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} />
        </div>
      ) : (
        <>
          <p className={styles.when}>
            {formatDate(saved.date, 'weekday')} {formatDate(saved.date, 'full')}, {formatTime(saved.startedAt)}
          </p>
          <SessionDetails session={saved} />
        </>
      )}
    </Sheet>
  )
}
