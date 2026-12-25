import { useState } from 'react'
import { useNow } from '../../hooks/useNow'
import { type DateKey, formatClock, formatDate, formatDuration, formatTime } from '../../lib/dates'
import { formatNumber, plural } from '../../lib/format'
import { useActions } from '../../state/actions'
import { useAllData } from '../../state/hooks'
import { dayRecord, estimateSeconds, groupsOf, nextWorkout } from '../../state/plan'
import { doneSets, volumeOf } from '../../state/session'
import type { PlannedExercise, Session, Workout } from '../../state/types'
import { DemoThumb } from '../exercise/Demo'
import { ExerciseSheet } from '../exercise/ExerciseSheet'
import { Card } from '../layout/Page'
import { DayPhotos } from '../photos/DayPhotos'
import { Button } from '../ui/Button'
import { Icon, type IconName } from '../ui/Icon'
import { ChooseWorkoutSheet } from '../workouts/ChooseWorkoutSheet'
import styles from './TodayCard.module.css'

function Status({ icon, children, tone }: { icon: IconName; children: string; tone?: 'done' | 'live' }) {
  return (
    <span className={styles.status} data-tone={tone}>
      <Icon name={icon} size={16} /> {children}
    </span>
  )
}

/** What today is about: the planned workout, the one that is running, how it went, or a rest day. */
export function TodayCard({ today }: { today: DateKey }) {
  const data = useAllData()
  const { startWorkout } = useActions()
  const [choosing, setChoosing] = useState(false)
  const record = dayRecord(data, today, today)
  const { live } = data.training
  const { workout } = record.plan
  const finished = record.sessions.at(-1)
  const next = nextWorkout(data.routine, today)

  return (
    <Card className={styles.card}>
      {live ? (
        <Running session={live.session} />
      ) : finished ? (
        <Finished session={finished} />
      ) : workout ? (
        <Planned workout={workout} onStart={() => startWorkout(workout, today)} />
      ) : (
        <>
          <Status icon="moon">Rest day</Status>
          <h2 className={styles.title}>Rest and recover</h2>
          <p className={styles.meta}>
            No workout is planned today. Muscles grow while you rest, so eat well and sleep early.
            {next && ` Next up: ${next.plan.name} on ${formatDate(next.date, 'weekday')}.`}
          </p>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => setChoosing(true)}>
              Train anyway
            </Button>
          </div>
        </>
      )}
      <Attendance today={today} trained={record.sessions.some(({ kind }) => kind === 'training')} marked={record.marked} />
      {choosing && (
        <ChooseWorkoutSheet
          title="Which workout?"
          onClose={() => setChoosing(false)}
          onChoose={(chosen) => {
            setChoosing(false)
            startWorkout(chosen, today)
          }}
        />
      )}
    </Card>
  )
}

function Planned({ workout, onStart }: { workout: Workout; onStart: () => void }) {
  const [shown, setShown] = useState<PlannedExercise | null>(null)
  const sets = workout.exercises.reduce((sum, exercise) => sum + exercise.sets, 0)
  const recovery = workout.kind === 'recovery'
  return (
    <>
      <Status icon={recovery ? 'moon' : 'clock'}>{recovery ? 'Recovery day, optional' : 'Not started yet'}</Status>
      <h2 className={styles.title}>{workout.name}</h2>
      {workout.exercises.length ? (
        <p className={styles.meta}>
          {groupsOf(workout.exercises).join(', ')}. {plural(workout.exercises.length, 'exercise')}, {plural(sets, 'set')}, about {formatDuration(Math.round(estimateSeconds(workout.exercises) / 300) * 300)}.
        </p>
      ) : (
        <p className={styles.meta}>This workout has no exercises yet. Add some on the Workouts page.</p>
      )}
      <ul className={styles.strip} aria-label="Exercises">
        {workout.exercises.map((exercise) => (
          <li key={exercise.id}>
            <button type="button" onClick={() => setShown(exercise)}>
              <DemoThumb demo={exercise.demo} className={styles.thumb} />
              <span>{exercise.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        <Button size="lg" onClick={onStart} disabled={!workout.exercises.length}>
          {recovery ? 'Start recovery' : 'Start workout'} <Icon name="arrowRight" />
        </Button>
      </div>
      {shown && <ExerciseSheet exercise={shown} onClose={() => setShown(null)} />}
    </>
  )
}

function Running({ session }: { session: Session }) {
  const now = useNow()
  return (
    <>
      <Status icon="timer" tone="live">
        In progress
      </Status>
      <h2 className={styles.title}>{session.name}</h2>
      <p className={styles.meta}>
        {formatClock((now - session.startedAt) / 1000)} so far, {doneSets(session)} of {plural(session.planned, 'set')} done.
      </p>
      <div className={styles.actions}>
        <Button size="lg" href="#/session">
          Continue workout <Icon name="arrowRight" />
        </Button>
      </div>
    </>
  )
}

function Finished({ session }: { session: Session }) {
  const volume = volumeOf(session.exercises)
  return (
    <>
      <Status icon="check" tone="done">
        {session.endedAt ? `Done at ${formatTime(session.endedAt)}` : 'Done'}
      </Status>
      <h2 className={styles.title}>{session.name}</h2>
      <p className={styles.meta}>
        {doneSets(session)} of {plural(session.planned, 'set')}
        {session.endedAt && ` in ${formatDuration((session.endedAt - session.startedAt) / 1000)}`}
        {volume > 0 && `, ${formatNumber(volume)} kg lifted in total`}. Well done.
      </p>
      <div className={styles.photo}>
        <DayPhotos date={session.date} prompt="Take today’s photo" />
      </div>
    </>
  )
}

function Attendance({ today, trained, marked }: { today: DateKey; trained: boolean; marked: boolean }) {
  const { markGym } = useActions()
  return (
    <div className={styles.attendance}>
      <span>
        <strong>Gym attendance</strong>
        {trained ? 'Checked in by your workout' : marked ? 'Checked in today' : 'Not checked in today'}
      </span>
      {trained ? (
        <Icon name="check" size={22} label="Attended" className={styles.attended} />
      ) : (
        <button type="button" aria-pressed={marked} className={styles.mark} onClick={() => markGym(today, !marked)}>
          <Icon name={marked ? 'check' : 'plus'} size={18} /> {marked ? 'Checked in' : 'Check in'}
        </button>
      )}
    </div>
  )
}
