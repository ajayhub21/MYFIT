import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { DemoThumb } from '../components/exercise/Demo'
import { Card, Empty, Page } from '../components/layout/Page'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Menu } from '../components/ui/Menu'
import { ChooseWorkoutSheet } from '../components/workouts/ChooseWorkoutSheet'
import { ExerciseEditor } from '../components/workouts/ExerciseEditor'
import { IdentifySheet } from '../components/workouts/IdentifySheet'
import { WorkoutPanel } from '../components/workouts/WorkoutPanel'
import { WorkoutSheet } from '../components/workouts/WorkoutSheet'
import { useToday } from '../hooks/useToday'
import { addDays, relativeDay, weekdayOf, weekdays } from '../lib/dates'
import { newId, plural } from '../lib/format'
import { useActions } from '../state/actions'
import { describePlan } from '../state/describe'
import { useApp } from '../state/hooks'
import { planFor } from '../state/plan'
import { routineSlice } from '../state/slices'
import type { PlannedExercise, Workout } from '../state/types'
import styles from './Workouts.module.css'

const { assignDay, editExercise, removeExercise } = routineSlice.actions

export default function Workouts() {
  const today = useToday()
  const routine = useApp((data) => data.routine)
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState<Workout | null>(null)
  const daysRef = useRef<HTMLElement>(null)

  const now = weekdayOf(today)
  const chosen = params.get('workout')
  const asked = Number(params.get('day') ?? NaN)
  const day = Number.isInteger(asked) && asked >= 0 && asked < 7 ? asked : now
  const spare = routine.workouts.filter(({ id }) => !routine.week.includes(id))
  const selected = spare.find(({ id }) => id === chosen) ?? routine.workouts.find(({ id }) => id === routine.week[day])
  const onDay = selected && !spare.includes(selected)
  /** The next date this weekday's workout is planned for, for moving it. */
  const next = onDay ? Array.from({ length: 14 }, (_, i) => addDays(today, i)).find((date) => planFor(routine, date).workout?.id === selected.id) : undefined

  // The chosen day may start out beyond the edge of the screen.
  useEffect(() => {
    const row = daysRef.current
    const tab = row?.children[day] as HTMLElement | undefined
    if (row && tab) row.scrollTo({ left: tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'instant' })
  }, [day])

  return (
    <Page
      title="Workouts"
      heading={
        <>
          Workouts <span className="muted">your weekly routine</span>
        </>
      }
      className={styles.page}
    >
      <nav ref={daysRef} aria-label="Days of the week" className={styles.days}>
        {weekdays.map((name, i) => {
          const workout = routine.workouts.find(({ id }) => id === routine.week[i])
          const current = i === day && !spare.some(({ id }) => id === chosen)
          return (
            <button key={name} type="button" aria-current={current ? 'true' : undefined} aria-label={`${name}: ${workout?.name ?? 'Rest'}`} onClick={() => setParams({ day: String(i) }, { replace: true })}>
              <strong>{name.slice(0, 3)}</strong>
              <span>{workout ? workout.name : 'Rest'}</span>
              {i === now && <i className={styles.today}>Today</i>}
            </button>
          )
        })}
      </nav>

      <div className={styles.layout}>
        {selected ? <WorkoutPanel key={selected.id} workout={selected} today={today} date={next} /> : <RestDay weekday={day} />}
        <div className={styles.side}>
          <Unassigned exercises={routine.unassigned} />
          <Card title="Other workouts">
            {spare.length > 0 ? (
              <ul className={styles.list}>
                {spare.map((workout) => (
                  <li key={workout.id}>
                    <button type="button" className={styles.other} aria-current={workout === selected ? 'true' : undefined} onClick={() => setParams({ workout: workout.id }, { replace: true })}>
                      <span>
                        <strong>{workout.name}</strong>
                        {plural(workout.exercises.length, 'exercise')}, not on a weekday
                      </span>
                      <Icon name="chevronRight" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.quiet}>Every workout has its weekday. Duplicate one, or build a new one, and it waits here until you give it a day.</p>
            )}
            <Button variant="secondary" onClick={() => setCreating({ id: newId(), name: '', kind: 'training', notes: '', exercises: [] })}>
              <Icon name="plus" /> New workout
            </Button>
          </Card>
        </div>
      </div>
      {next && next !== today && onDay && <p className={styles.footnote}>Next time: {relativeDay(next, today)}.</p>}
      {creating && <WorkoutSheet isNew workout={creating} onClose={() => setCreating(null)} />}
    </Page>
  )
}

function RestDay({ weekday }: { weekday: number }) {
  const [choosing, setChoosing] = useState(false)
  const { changeRoutine } = useActions()
  return (
    <Card title={`${weekdays[weekday]} is a rest day`}>
      <Empty
        action={
          <Button variant="secondary" onClick={() => setChoosing(true)}>
            Plan a workout here
          </Button>
        }
      >
        Nothing is scheduled. Rest is part of the plan: this is when your body builds muscle.
      </Empty>
      {choosing && (
        <ChooseWorkoutSheet
          title={`Every ${weekdays[weekday]}`}
          onClose={() => setChoosing(false)}
          onChoose={(workout) => {
            changeRoutine(`${workout.name} is now also on ${weekdays[weekday]}`, (dispatch) => dispatch(assignDay({ weekday, workout: workout.id })))
            setChoosing(false)
          }}
        />
      )}
    </Card>
  )
}

function Unassigned({ exercises }: { exercises: PlannedExercise[] }) {
  const { changeRoutine } = useActions()
  const [open, setOpen] = useState<{ kind: 'identify' | 'edit' | 'move'; exercise: PlannedExercise } | null>(null)
  if (!exercises.length) return null
  const close = () => setOpen(null)
  return (
    <Card title="Not on a day yet">
      <ul className={styles.list}>
        {exercises.map((exercise) => (
          <li key={exercise.id} className={styles.loose}>
            <DemoThumb demo={exercise.demo} />
            <div className={styles.looseText}>
              <strong>{exercise.name}</strong>
              <p>{exercise.question ?? describePlan(exercise)}</p>
              <Button variant="secondary" size="sm" onClick={() => setOpen({ kind: exercise.question ? 'identify' : 'move', exercise })}>
                {exercise.question ? 'Which exercise is it?' : 'Choose a day'}
              </Button>
            </div>
            <Menu
              label={`Options for ${exercise.name}`}
              items={[
                { label: 'Edit', icon: 'edit', onSelect: () => setOpen({ kind: 'edit', exercise }) },
                { label: 'Add to a workout', icon: 'move', onSelect: () => setOpen({ kind: 'move', exercise }) },
                { label: 'Delete', icon: 'trash', danger: true, onSelect: () => changeRoutine(`${exercise.name} deleted`, (dispatch) => dispatch(removeExercise(exercise.id))) },
              ]}
            />
          </li>
        ))}
      </ul>
      {open?.kind === 'identify' && <IdentifySheet exercise={open.exercise} unassigned onClose={close} />}
      {open?.kind === 'edit' && (
        <ExerciseEditor exercise={open.exercise} onClose={close} onSave={({ id, ...changes }) => changeRoutine(`${changes.name} saved`, (dispatch) => dispatch(editExercise({ id, changes })))} />
      )}
      {open?.kind === 'move' && (
        <ChooseWorkoutSheet
          title={`Add ${open.exercise.name} to`}
          onClose={close}
          onChoose={(workout) => {
            changeRoutine(`${open.exercise.name} added to ${workout.name}`, (dispatch) => dispatch(routineSlice.actions.moveExercise({ id: open.exercise.id, to: workout.id })))
            close()
          }}
        />
      )}
    </Card>
  )
}
