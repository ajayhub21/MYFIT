import { useState } from 'react'
import { exercises } from '../../data/exercises'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { routineSlice } from '../../state/slices'
import type { PlannedExercise } from '../../state/types'
import { DemoLoop } from '../exercise/Demo'
import { Button } from '../ui/Button'
import { Select, TextField } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import { LibrarySheet } from './LibrarySheet'
import styles from './List.module.css'

const { editExercise, moveExercise } = routineSlice.actions

/** For an exercise whose movement is not certain: compare the candidates, confirm one, and give it a day. */
export function IdentifySheet({ exercise, unassigned, onClose }: { exercise: PlannedExercise; unassigned: boolean; onClose: () => void }) {
  const workouts = useApp((data) => data.routine.workouts)
  const { changeRoutine } = useActions()
  const [options, setOptions] = useState(exercise.candidates)
  const [picked, setPicked] = useState<string | null>(null)
  const [name, setName] = useState(exercise.name)
  const [day, setDay] = useState('')
  const [browsing, setBrowsing] = useState(false)

  const pick = (id: string) => {
    setPicked(id)
    setName(exercises.get(id)?.name ?? exercise.name)
  }

  const save = () => {
    const guide = picked ? exercises.get(picked) : undefined
    changeRoutine(`${name.trim()} is confirmed`, (dispatch) => {
      dispatch(editExercise({ id: exercise.id, changes: { name: name.trim(), question: null, candidates: [], ...(guide && { demo: guide.id, group: guide.group, perSide: guide.plan.perSide ?? false }) } }))
      if (unassigned && day) dispatch(moveExercise({ id: exercise.id, to: day }))
    })
  }

  return (
    <>
      <Sheet
        title="Which movement is it?"
        onClose={onClose}
        footer={(close) => (
          <Button
            size="lg"
            disabled={!picked || !name.trim()}
            onClick={() => {
              save()
              close()
            }}
          >
            Confirm
          </Button>
        )}
      >
        <div className={styles.form}>
          <p className={styles.hint}>{exercise.question}</p>
          <div className={styles.candidates} role="group" aria-label="Possible movements">
            {options.map((id) => (
              <button key={id} type="button" className={styles.candidate} aria-pressed={picked === id} onClick={() => pick(id)}>
                <DemoLoop demo={id} />
                <span>{exercises.get(id)?.name}</span>
              </button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => setBrowsing(true)}>
            None of these, show all exercises
          </Button>
          {picked && <TextField label="Name in your plan" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />}
          {picked && unassigned && (
            <Select label="Add it to" value={day} onChange={(event) => setDay(event.target.value)}>
              <option value="">Decide later</option>
              {workouts.map((workout) => (
                <option key={workout.id} value={workout.id}>
                  {workout.name}
                </option>
              ))}
            </Select>
          )}
        </div>
      </Sheet>
      {browsing && (
        <LibrarySheet
          title="All exercises"
          onClose={() => setBrowsing(false)}
          onPick={({ id }) => {
            setOptions((before) => (before.includes(id) ? before : [id, ...before]))
            pick(id)
            setBrowsing(false)
          }}
        />
      )}
    </>
  )
}
