import { useState } from 'react'
import { planExercise } from '../../data/routine'
import { useReorder } from '../../hooks/useReorder'
import type { DateKey } from '../../lib/dates'
import { formatDuration } from '../../lib/dates'
import { newId, plural } from '../../lib/format'
import { useActions } from '../../state/actions'
import { describePlan, describeTarget } from '../../state/describe'
import { useApp } from '../../state/hooks'
import { estimateSeconds, groupsOf } from '../../state/plan'
import { performances, readyFor } from '../../state/session'
import { routineSlice } from '../../state/slices'
import type { PlannedExercise, Workout } from '../../state/types'
import { DemoThumb } from '../exercise/Demo'
import { ExerciseSheet } from '../exercise/ExerciseSheet'
import { Card, Empty } from '../layout/Page'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Menu } from '../ui/Menu'
import { ChooseWorkoutSheet } from './ChooseWorkoutSheet'
import { ExerciseEditor } from './ExerciseEditor'
import { IdentifySheet } from './IdentifySheet'
import { LibrarySheet } from './LibrarySheet'
import { MoveDateSheet } from './MoveDateSheet'
import styles from './WorkoutPanel.module.css'
import { WorkoutSheet } from './WorkoutSheet'

const { addExercise, addWorkout, editExercise, moveExercise, removeExercise, removeWorkout } = routineSlice.actions

type Open =
  | { kind: 'guide' | 'edit' | 'identify' | 'move'; exercise: PlannedExercise }
  | { kind: 'custom'; exercise: PlannedExercise }
  | { kind: 'library' | 'workout' | 'date' }
  | null

/** One workout with all its exercises, and everything that can be changed about it. */
export function WorkoutPanel({ workout, today, date }: { workout: Workout; today: DateKey; /** The next day it is planned for. */ date?: DateKey }) {
  const { startWorkout, changeRoutine } = useActions()
  const history = useApp((data) => data.training.history)
  const [open, setOpen] = useState<Open>(null)
  const [sorting, setSorting] = useState(false)
  const close = () => setOpen(null)
  const { exercises } = workout
  const ids = exercises.map(({ id }) => id)

  const { listRef, handle, row } = useReorder(ids, (id, at) => {
    const name = exercises.find((exercise) => exercise.id === id)?.name
    changeRoutine(`${name} is now number ${at + 1}`, (dispatch) => dispatch(moveExercise({ id, to: workout.id, at })))
  })

  const duplicate = () =>
    changeRoutine(`${workout.name} duplicated`, (dispatch) =>
      dispatch(addWorkout({ ...workout, id: newId(), name: `${workout.name} (copy)`, exercises: exercises.map((exercise) => ({ ...exercise, id: newId() })) })),
    )

  return (
    <Card className={styles.panel}>
      <header className={styles.header}>
        <div>
          <h2>{workout.name}</h2>
          <p>
            {exercises.length ? (
              <>
                {groupsOf(exercises).join(', ')}. {plural(exercises.length, 'exercise')}, about {formatDuration(Math.round(estimateSeconds(exercises) / 300) * 300)}.
              </>
            ) : (
              'No exercises yet.'
            )}
          </p>
        </div>
        <Menu
          label={`Options for ${workout.name}`}
          items={[
            { label: 'Edit name, days and notes', icon: 'edit', onSelect: () => setOpen({ kind: 'workout' }) },
            exercises.length > 1 && { label: 'Change the order', icon: 'grip', onSelect: () => setSorting(true) },
            date !== undefined && { label: 'Move to another date', icon: 'calendar', onSelect: () => setOpen({ kind: 'date' }) },
            { label: 'Duplicate workout', icon: 'copy', onSelect: duplicate },
            { label: 'Delete workout', icon: 'trash', danger: true, onSelect: () => changeRoutine(`${workout.name} deleted. Your completed workouts are kept.`, (dispatch) => dispatch(removeWorkout(workout.id))) },
          ]}
        />
      </header>
      {workout.notes && <p className={styles.notes}>{workout.notes}</p>}

      <ul ref={listRef} className={styles.list}>
        {exercises.map((exercise) => {
          const target = describeTarget(exercise)
          const more = readyFor(exercise, performances(history, { plannedId: exercise.id, name: exercise.name }).at(-1))
          return (
            <li key={exercise.id} className={styles.row} {...row(exercise.id)}>
              <button type="button" className={styles.main} onClick={() => setOpen({ kind: 'guide', exercise })} disabled={sorting}>
                <DemoThumb demo={exercise.demo} />
                <span className={styles.text}>
                  <strong>{exercise.name}</strong>
                  <span>{describePlan(exercise)}</span>
                  {target ? <span>{target}</span> : null}
                  {exercise.question && <span className={styles.flag}>Not confirmed yet</span>}
                  {more !== null && (exercise.weight === null || exercise.weight < more) && <span className={styles.flag}>Ready for {more} kg</span>}
                </span>
              </button>
              {sorting ? (
                <button type="button" className={styles.grip} aria-label={`Move ${exercise.name}. Use the up and down arrow keys.`} {...handle(exercise.id)}>
                  <Icon name="grip" size={22} />
                </button>
              ) : (
                <Menu
                  label={`Options for ${exercise.name}`}
                  items={[
                    exercise.question !== null && { label: 'Which exercise is it?', icon: 'question', onSelect: () => setOpen({ kind: 'identify', exercise }) },
                    { label: 'Edit', icon: 'edit', onSelect: () => setOpen({ kind: 'edit', exercise }) },
                    { label: 'Move to another workout', icon: 'move', onSelect: () => setOpen({ kind: 'move', exercise }) },
                    {
                      label: 'Duplicate',
                      icon: 'copy',
                      onSelect: () =>
                        changeRoutine(`${exercise.name} duplicated`, (dispatch) => dispatch(addExercise({ place: workout.id, exercise: { ...exercise, id: newId() }, at: ids.indexOf(exercise.id) + 1 }))),
                    },
                    { label: 'Delete', icon: 'trash', danger: true, onSelect: () => changeRoutine(`${exercise.name} deleted. Past workouts keep it.`, (dispatch) => dispatch(removeExercise(exercise.id))) },
                  ]}
                />
              )}
            </li>
          )
        })}
      </ul>
      {!exercises.length && <Empty>Add exercises from the library. Each one comes with a 3D demonstration.</Empty>}

      <div className={styles.actions}>
        {sorting ? (
          <Button size="lg" onClick={() => setSorting(false)}>
            <Icon name="check" /> Done
          </Button>
        ) : (
          <>
            <Button size="lg" disabled={!exercises.length} onClick={() => startWorkout(workout, today)}>
              {workout.kind === 'recovery' ? 'Start recovery' : 'Start workout'} <Icon name="arrowRight" />
            </Button>
            <Button size="lg" variant="secondary" onClick={() => setOpen({ kind: 'library' })}>
              <Icon name="plus" /> Add exercise
            </Button>
          </>
        )}
      </div>

      {open?.kind === 'guide' && <ExerciseSheet exercise={open.exercise} onClose={close} onEdit={() => setOpen({ kind: 'edit', exercise: open.exercise })} />}
      {open?.kind === 'edit' && (
        <ExerciseEditor
          exercise={open.exercise}
          onClose={close}
          onSave={({ id, ...changes }) => changeRoutine(`${changes.name} saved`, (dispatch) => dispatch(editExercise({ id, changes })))}
        />
      )}
      {open?.kind === 'custom' && (
        <ExerciseEditor isNew exercise={open.exercise} onClose={close} onSave={(exercise) => changeRoutine(`${exercise.name} added`, (dispatch) => dispatch(addExercise({ place: workout.id, exercise })))} />
      )}
      {open?.kind === 'identify' && <IdentifySheet exercise={open.exercise} unassigned={false} onClose={close} />}
      {open?.kind === 'move' && (
        <ChooseWorkoutSheet
          title={`Move ${open.exercise.name} to`}
          exclude={workout.id}
          onClose={close}
          onChoose={(to) => {
            changeRoutine(`${open.exercise.name} moved to ${to.name}`, (dispatch) => dispatch(moveExercise({ id: open.exercise.id, to: to.id })))
            close()
          }}
        />
      )}
      {open?.kind === 'library' && (
        <LibrarySheet
          title="Add an exercise"
          chosen={exercises.flatMap(({ demo }) => demo ?? [])}
          onClose={close}
          onPick={(guide) => changeRoutine(`${guide.name} added`, (dispatch) => dispatch(addExercise({ place: workout.id, exercise: planExercise(newId(), guide.id) })))}
          onCustom={(name) => setOpen({ kind: 'custom', exercise: planExercise(newId(), null, name ? { name } : {}) })}
        />
      )}
      {open?.kind === 'workout' && <WorkoutSheet workout={workout} onClose={close} />}
      {open?.kind === 'date' && date && <MoveDateSheet from={date} onClose={close} />}
    </Card>
  )
}
