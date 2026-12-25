import { useState } from 'react'
import { type DateKey, formatDate } from '../../lib/dates'
import { formatKg, formatLitres, formatNumber, plural } from '../../lib/format'
import { useActions } from '../../state/actions'
import { statusNames } from '../../state/describe'
import { useAllData } from '../../state/hooks'
import { eaten } from '../../state/meals'
import { dayRecord, groupsOf } from '../../state/plan'
import { routineSlice } from '../../state/slices'
import type { Note, Session } from '../../state/types'
import { Card } from '../layout/Page'
import { MealSheet } from '../log/MealSheet'
import { NoteSheet } from '../log/NoteSheet'
import { WeightSheet } from '../log/WeightSheet'
import { CheckRow } from '../form/CheckRow'
import { DayPhotos } from '../photos/DayPhotos'
import { SessionRow } from '../progress/SessionRow'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Menu } from '../ui/Menu'
import { ChooseWorkoutSheet } from '../workouts/ChooseWorkoutSheet'
import { MoveDateSheet } from '../workouts/MoveDateSheet'
import styles from './DayDetails.module.css'
import { DayMark } from './DayMark'

type Open = 'move' | 'choose' | 'weight' | 'meal' | 'note' | Note | null

/** Everything about one day: the plan, what was done, body weight, food, photos and notes. */
export function DayDetails({ date, today }: { date: DateKey; today: DateKey }) {
  const data = useAllData()
  const { startWorkout, markGym, changeRoutine } = useActions()
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)

  const record = dayRecord(data, date, today)
  const { plan, sessions, marked, status } = record
  const { workout } = plan
  const future = date > today
  const weight = data.body.find((entry) => entry.date === date)
  const day = data.days[date]
  const food = eaten(day)
  const meals = day ? Object.keys(day.eaten).length + day.extras.length : 0
  const notes = data.notes.filter((note) => note.date === date)
  const checks = data.checks.filter((check) => check.date === date)

  return (
    <Card
      title={
        <>
          {formatDate(date, 'weekday')} <span className="muted">{formatDate(date, 'day')}</span>
        </>
      }
      className={styles.card}
    >
      {status !== 'blank' && (
        <p className={styles.status}>
          <DayMark status={status} size={24} /> {status === 'trained' && !sessions.length ? 'Gym day, marked by hand' : statusNames[status]}
        </p>
      )}

      {sessions.length > 0 ? (
        <ul className={styles.sessions}>
          {sessions.map((session: Session) => (
            <li key={session.id}>
              <SessionRow session={session} />
            </li>
          ))}
        </ul>
      ) : (
        plan.kind !== 'rest' &&
        status !== 'blank' && (
          <div className={styles.plan}>
            <strong>{plan.name}</strong>
            {workout && workout.exercises.length > 0 && (
              <span>
                {groupsOf(workout.exercises).join(', ')}. {plural(workout.exercises.length, 'exercise')}.
              </span>
            )}
            {plan.moved && <span>Changed for this day only.</span>}
          </div>
        )
      )}
      {checks.length > 0 && (
        <ul className={styles.sessions}>
          {checks.map((check) => (
            <li key={check.id}>
              <CheckRow check={check} />
            </li>
          ))}
        </ul>
      )}

      {date >= today && !sessions.length && (
        <div className={styles.buttons}>
          {date === today && workout && workout.exercises.length > 0 && !data.training.live && <Button onClick={() => startWorkout(workout, today)}>{workout.kind === 'recovery' ? 'Start recovery' : 'Start workout'}</Button>}
          {workout ? (
            <Menu
              label="Change this day"
              className={styles.change}
              items={[
                { label: 'Move to another day', icon: 'swap', onSelect: () => setOpen('move') },
                { label: 'Choose another workout', icon: 'dumbbell', onSelect: () => setOpen('choose') },
                {
                  label: 'Make it a rest day',
                  icon: 'moon',
                  onSelect: () => changeRoutine(`${formatDate(date, 'weekday')} is a rest day now`, (dispatch) => dispatch(routineSlice.actions.planDates({ [date]: null }))),
                },
              ]}
            >
              Change day <Icon name="chevronDown" size={16} />
            </Menu>
          ) : (
            <Button variant="secondary" onClick={() => setOpen('choose')}>
              Plan a workout
            </Button>
          )}
        </div>
      )}

      {!future && (
        <>
          {!sessions.some(({ kind }) => kind === 'training') && (
            <button type="button" className={styles.attend} aria-pressed={marked} onClick={() => markGym(date, !marked)}>
              <span className={styles.box}>{marked && <Icon name="check" size={16} strokeWidth={2.6} />}</span>I went to the gym
            </button>
          )}
          <ul className={styles.log}>
            <li>
              <button type="button" onClick={() => setOpen('weight')}>
                <Icon name="scale" size={20} />
                <span>Body weight</span>
                <strong>{weight ? formatKg(weight.kg) : 'Add'}</strong>
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setOpen('meal')}>
                <Icon name="bowl" size={20} />
                <span>Meals</span>
                <strong>{meals ? `${formatNumber(food.kcal)} kcal, ${formatNumber(food.protein)} g protein` : 'Add'}</strong>
              </button>
            </li>
            {Boolean(day?.water) && (
              <li>
                <p>
                  <Icon name="drop" size={20} />
                  <span>Water</span>
                  <strong>{formatLitres(day!.water)}</strong>
                </p>
              </li>
            )}
          </ul>
          <section>
            <h3>Photos</h3>
            <DayPhotos key={date} date={date} prompt={date === today ? 'Take today’s photo' : 'Add a photo'} />
          </section>
        </>
      )}

      <section>
        <h3>Notes</h3>
        {notes.map((note) => (
          <button key={note.id} type="button" className={styles.note} onClick={() => setOpen(note)}>
            <span>{note.topic}</span>
            {note.text}
          </button>
        ))}
        <Button variant="secondary" size="sm" onClick={() => setOpen('note')}>
          <Icon name="plus" size={16} /> Add a note
        </Button>
      </section>

      {open === 'move' && <MoveDateSheet from={date} onClose={close} />}
      {open === 'choose' && (
        <ChooseWorkoutSheet
          title={`${formatDate(date, 'weekday')} ${formatDate(date, 'dayShort')} only`}
          exclude={workout?.id}
          onClose={close}
          onChoose={(chosen) => {
            changeRoutine(`${chosen.name} planned for ${formatDate(date, 'weekday')}`, (dispatch) => dispatch(routineSlice.actions.planDates({ [date]: chosen.id })))
            close()
          }}
        />
      )}
      {open === 'weight' && <WeightSheet date={date} onClose={close} />}
      {open === 'meal' && <MealSheet date={date} onClose={close} />}
      {open === 'note' && <NoteSheet date={date} onClose={close} />}
      {open !== null && typeof open === 'object' && <NoteSheet note={open} onClose={close} />}
    </Card>
  )
}
