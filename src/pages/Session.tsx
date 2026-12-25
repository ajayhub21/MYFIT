import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { DemoLoop, DemoThumb } from '../components/exercise/Demo'
import { ExerciseSheet } from '../components/exercise/ExerciseSheet'
import { FormCheckButton } from '../components/form/FormCheckButton'
import { FinishSheet } from '../components/session/FinishSheet'
import { RestTimer } from '../components/session/RestTimer'
import { SessionDone } from '../components/session/SessionDone'
import { SetList } from '../components/session/SetList'
import { Button } from '../components/ui/Button'
import { TextArea } from '../components/ui/Field'
import { Icon } from '../components/ui/Icon'
import { Sheet } from '../components/ui/Sheet'
import { LibrarySheet } from '../components/workouts/LibrarySheet'
import { planExercise } from '../data/routine'
import { useNow } from '../hooks/useNow'
import { useToday } from '../hooks/useToday'
import { useWakeLock } from '../hooks/useWakeLock'
import { prepareSound } from '../lib/alarm'
import { formatClock, relativeDay } from '../lib/dates'
import { newId } from '../lib/format'
import { holdOcean } from '../lib/oceanHold'
import { toast } from '../lib/toast'
import { describeRange, describeSets, nameSet } from '../state/describe'
import { useApp, useAppDispatch } from '../state/hooks'
import { logExercise, performances, readyFor } from '../state/session'
import { trainingSlice } from '../state/slices'
import type { LoggedExercise, Session as Workout } from '../state/types'
import styles from './Session.module.css'

const { discardSession, editSet, finishSession, goTo, insertExercise, noteExercise, rest: setRest } = trainingSlice.actions

export default function Session() {
  const live = useApp((data) => data.training.live)
  const [params] = useSearchParams()
  const history = useApp((data) => data.training.history)
  // Remembered, so that saving leads straight to the summary: the address changes a moment later.
  const [lastId, setLastId] = useState(live?.session.id)
  if (live && live.session.id !== lastId) setLastId(live.session.id)
  const done = history.find(({ id }) => id === (params.get('done') ?? lastId))

  // The sea stands still here, to save battery at the gym.
  useEffect(() => holdOcean(), [])

  if (live) return <Live key={live.session.id} session={live.session} position={live.position} />
  if (done) return <SessionDone session={done} />
  return <Navigate to="/" replace />
}

const share = ({ sets }: LoggedExercise) => (sets.length ? sets.filter(({ done }) => done).length / sets.length : 0)

function Elapsed({ since }: { since: number }) {
  return <span role="timer">{formatClock((useNow() - since) / 1000)}</span>
}

function Live({ session, position }: { session: Workout; position: number }) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const today = useToday()
  const settings = useApp((data) => data.settings)
  const history = useApp((data) => data.training.history)
  const rest = useApp((data) => data.training.live?.rest ?? null)
  const [open, setOpen] = useState<'guide' | 'finish' | 'list' | 'library' | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const close = () => setOpen(null)

  useWakeLock(settings.keepAwake)
  useEffect(() => {
    document.title = `${session.name} | MY FIT`
  }, [session.name])

  const { exercises } = session
  const exercise = exercises[position]
  const after = exercises[position + 1]
  const finished = exercise && exercise.sets.every(({ done }) => done)
  /** The set with the large controls: the one that was tapped, or the first one still to do. */
  const active = exercise ? (chosen !== null && exercise.sets[chosen] ? chosen : exercise.sets.findIndex(({ done }) => !done)) : -1
  const current = exercise?.sets[active]
  const last = exercise && performances(history, exercise).at(-1)
  const heavier = exercise && readyFor({ ...exercise, sets: exercise.sets.filter(({ kind }) => kind === 'work').length }, last)

  const show = (index: number) => {
    dispatch(goTo(index))
    setChosen(null)
    topRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }

  const tick = (index: number) => {
    setChosen(null)
    if (exercise.sets[index].done) return
    prepareSound()
    dispatch(editSet({ exercise: exercise.id, set: index, changes: { done: true } }))
    const next = exercise.sets[index + 1]
    if (next?.kind === 'drop' && !next.done) {
      dispatch(setRest(null))
      toast('Drop set: lower the weight and keep going')
      return
    }
    const everything = exercises.every((entry) => entry.sets.every((set, i) => set.done || (entry === exercise && i === index)))
    if (settings.restAuto && exercise.rest > 0 && !everything) {
      const total = exercise.sets[index].kind === 'warmup' ? Math.min(exercise.rest, 60) : exercise.rest
      dispatch(setRest({ endsAt: Date.now() + total * 1000, total }))
    }
  }

  const save = (note: string) => {
    const { id } = session
    dispatch(finishSession({ endedAt: Date.now(), note }))
    void navigate(`/session?done=${id}`, { replace: true })
  }

  const discard = () => {
    dispatch(discardSession())
    void navigate('/', { replace: true })
    toast('Workout cancelled. Nothing was recorded.')
  }

  return (
    <div className={styles.live} ref={topRef}>
      <header className={styles.top}>
        <div className={styles.bar}>
          <button type="button" className={styles.icon} onClick={() => void navigate('/')} aria-label="Back to the app. The workout keeps running.">
            <Icon name="chevronDown" size={24} />
          </button>
          <p>
            <strong>{session.name}</strong>
            <Elapsed since={session.startedAt} />
          </p>
          <Button size="sm" variant={exercises.every(({ sets }) => sets.every(({ done }) => done)) ? 'primary' : 'secondary'} onClick={() => setOpen('finish')}>
            Finish
          </Button>
        </div>
        <ol className={styles.progress} aria-label="Exercises in this workout">
          {exercises.map((entry, i) => (
            <li key={entry.id}>
              <button type="button" aria-label={`${entry.name}, ${Math.round(share(entry) * 100)}% done`} aria-current={i === position ? 'step' : undefined} onClick={() => show(i)}>
                <span style={{ scale: `${share(entry)} 1` }} />
              </button>
            </li>
          ))}
        </ol>
      </header>

      {exercise ? (
        <div className={styles.content}>
          <div className={styles.stage}>
            <button type="button" className={styles.demo} onClick={() => setOpen('guide')} aria-label={`How to do ${exercise.name}`}>
              {exercise.demo ? <DemoLoop demo={exercise.demo} className={styles.loop} /> : <Icon name="question" size={40} />}
              <span className={styles.chip}>
                <Icon name="info" size={18} /> How to
              </span>
            </button>
            <FormCheckButton key={exercise.id} exercise={exercise} className={styles.chip} />
          </div>
          <div className={styles.name}>
            <h1>{exercise.name}</h1>
            <button type="button" onClick={() => setOpen('list')}>
              {position + 1} of {exercises.length} <Icon name="chevronDown" size={16} />
            </button>
          </div>
          <dl className={styles.facts}>
            <div>
              <dt>Goal</dt>
              <dd>
                {describeRange(exercise)}
                {exercise.perSide && ' each side'}
              </dd>
            </div>
            <div>
              <dt>Last time</dt>
              <dd>{last ? `${describeSets(last.exercise)} (${relativeDay(last.session.date, today)})` : 'First time'}</dd>
            </div>
          </dl>
          {heavier && (
            <p className={styles.hint}>
              <Icon name="arrowUpRight" size={18} /> You reached {exercise.max} reps in every set. Try {heavier} kg today.
            </p>
          )}
          <SetList key={exercise.id} exercise={exercise} active={active} onChoose={setChosen} />
          {exercise.dropNotes && <p className={styles.planned}>{exercise.dropNotes}</p>}
          {exercise.notes && <p className={styles.planned}>{exercise.notes}</p>}
          <TextArea label="Note for today" rows={2} maxLength={1000} placeholder="Seat position, pain, how it felt" value={exercise.note} onChange={(event) => dispatch(noteExercise({ exercise: exercise.id, note: event.target.value }))} />
        </div>
      ) : (
        <div className={styles.content}>
          <p className={styles.planned}>This workout has no exercises.</p>
          <Button onClick={() => setOpen('library')}>Add an exercise</Button>
        </div>
      )}

      <footer className={styles.bottom}>
        {rest && <RestTimer rest={rest} next={finished ? (after ? `Next: ${after.name}` : 'Last one done') : `Next: ${exercise?.name ?? ''}`} />}
        <div className={styles.steps}>
          <Button variant="secondary" size="lg" disabled={position === 0} onClick={() => show(position - 1)} aria-label="Previous exercise">
            <Icon name="chevronLeft" size={22} />
          </Button>
          {current ? (
            <Button size="lg" className={styles.next} disabled={!current.amount} onClick={() => tick(active)}>
              <Icon name="check" size={22} strokeWidth={2.4} />
              <span>{current.done ? `Save ${nameSet(exercise, active).toLowerCase()}` : `${nameSet(exercise, active)} done`}</span>
            </Button>
          ) : after ? (
            <Button size="lg" className={styles.next} onClick={() => show(position + 1)}>
              <span>{after.name}</span> <Icon name="arrowRight" />
            </Button>
          ) : (
            <Button size="lg" className={styles.next} onClick={() => setOpen('finish')}>
              Finish workout
            </Button>
          )}
          <Button variant="secondary" size="lg" disabled={!after} onClick={() => show(position + 1)} aria-label="Next exercise">
            <Icon name="chevronRight" size={22} />
          </Button>
        </div>
      </footer>

      {open === 'guide' && exercise && <ExerciseSheet exercise={exercise} onClose={close} />}
      {open === 'finish' && <FinishSheet session={session} onSave={save} onDiscard={discard} onClose={close} />}
      {open === 'list' && (
        <Sheet title={session.name} size="sm" onClose={close}>
          <ol className={styles.list}>
            {exercises.map((entry, i) => (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-current={i === position ? 'step' : undefined}
                  onClick={(event) => {
                    show(i)
                    event.currentTarget.closest('dialog')?.close()
                  }}
                >
                  <DemoThumb demo={entry.demo} className={styles.small} />
                  <span>
                    <strong>{entry.name}</strong>
                    {entry.sets.filter(({ done }) => done).length} of {entry.sets.length} sets done
                  </span>
                  {share(entry) === 1 && <Icon name="check" size={22} label="Finished" />}
                </button>
              </li>
            ))}
          </ol>
          <Button variant="secondary" onClick={() => setOpen('library')}>
            <Icon name="plus" /> Add an exercise for today
          </Button>
        </Sheet>
      )}
      {open === 'library' && (
        <LibrarySheet
          title="Add for today"
          onClose={close}
          onPick={(guide) => {
            dispatch(insertExercise(logExercise(planExercise(newId(), guide.id), history)))
            toast(`${guide.name} added to this workout`)
            close()
          }}
        />
      )}
    </div>
  )
}
