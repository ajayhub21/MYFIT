import { lazy, Suspense, useState } from 'react'
import { exercises } from '../../data/exercises'
import { type MuscleId, muscleNames } from '../../data/muscles'
import { useToday } from '../../hooks/useToday'
import { asset } from '../../lib/asset'
import { relativeDay } from '../../lib/dates'
import { describePlan, describeSet, describeSets, describeTarget } from '../../state/describe'
import { useApp } from '../../state/hooks'
import { bestSet, estimatedMax, performances } from '../../state/session'
import type { LoggedExercise, PlannedExercise } from '../../state/types'
import { CheckRow } from '../form/CheckRow'
import { FormCheckButton } from '../form/FormCheckButton'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { DemoLoop } from './Demo'
import styles from './ExerciseSheet.module.css'

const Viewer3D = lazy(() => import('./Viewer3D'))

interface ExerciseSheetProps {
  /** From the routine, or from a running workout. */
  exercise: PlannedExercise | LoggedExercise
  onClose: () => void
  onEdit?: () => void
}

function Muscles({ title, ids, kind }: { title: string; ids: readonly MuscleId[]; kind: 'main' | 'helper' }) {
  if (!ids.length) return null
  return (
    <p className={styles.muscles} data-kind={kind}>
      <span>{title}</span> {ids.map((id) => muscleNames[id]).join(', ')}
    </p>
  )
}

/** Everything about one exercise: the 3D demonstration, how to do it, and how it went so far. */
export function ExerciseSheet({ exercise, onClose, onEdit }: ExerciseSheetProps) {
  const [turning, setTurning] = useState(false)
  const guide = exercise.demo ? exercises.get(exercise.demo) : undefined
  const planned = 'question' in exercise ? exercise : null

  return (
    <Sheet
      title={exercise.name}
      size="lg"
      onClose={onClose}
      footer={
        onEdit &&
        ((close) => (
          <Button
            variant="secondary"
            onClick={() => {
              close()
              onEdit()
            }}
          >
            <Icon name="edit" /> Edit sets, reps and weight
          </Button>
        ))
      }
    >
      <div className={styles.layout}>
        {guide && (
          <div className={styles.demo}>
            {turning ? (
              <Suspense fallback={<DemoLoop demo={guide.id} />}>
                <Viewer3D demo={guide.id} />
              </Suspense>
            ) : (
              <DemoLoop demo={guide.id} />
            )}
            <div className={styles.demoActions}>
              <button type="button" onClick={() => setTurning(!turning)}>
                <Icon name={turning ? 'play' : 'cube'} /> {turning ? 'Back to the animation' : 'Turn it in 3D'}
              </button>
              <a href={asset(`demos/${guide.id}.gif`)} download={`${guide.id}.gif`}>
                <Icon name="download" /> Save GIF
              </a>
              <FormCheckButton exercise={{ name: exercise.name, demo: guide.id }} />
            </div>
          </div>
        )}
        <div className={styles.text}>
          {planned && (
            <p className={styles.plan}>
              <strong>{describePlan(planned)}</strong>
              {describeTarget(planned) && <span>Target {describeTarget(planned)}</span>}
            </p>
          )}
          {planned?.question && <p className={styles.question}>{planned.question}</p>}
          {guide ? (
            <>
              <div>
                <Muscles title="Works" ids={guide.primary} kind="main" />
                <Muscles title="Also" ids={guide.secondary} kind="helper" />
              </div>
              <section>
                <h3>How to do it</h3>
                <ol className={styles.steps}>
                  {guide.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>
              <section>
                <h3>Avoid</h3>
                <ul className={styles.avoid}>
                  {guide.avoid.map((mistake) => (
                    <li key={mistake}>{mistake}</li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <p className={styles.quiet}>This exercise has no demonstration yet. Edit it to pick the matching movement.</p>
          )}
          {exercise.notes && (
            <section>
              <h3>Your notes</h3>
              <p className={styles.quiet}>{exercise.notes}</p>
            </section>
          )}
          <History exercise={exercise} />
          <FormChecks demo={exercise.demo} />
          {guide?.source && (
            <p className={styles.source}>
              Technique checked against{' '}
              <a href={guide.source.url} target="_blank" rel="noopener noreferrer">
                {guide.source.label}
              </a>
              . Equipment: {guide.gear.toLowerCase()}.
            </p>
          )}
        </div>
      </div>
    </Sheet>
  )
}

function FormChecks({ demo }: { demo: string | null }) {
  const checks = useApp((data) => data.checks)
  const mine = checks.filter((check) => check.demo === demo).slice(-3)
  if (!mine.length) return null
  return (
    <section>
      <h3>Your form checks</h3>
      <ul>
        {mine.reverse().map((check) => (
          <li key={check.id}>
            <CheckRow check={check} showDate />
          </li>
        ))}
      </ul>
    </section>
  )
}

function History({ exercise }: { exercise: PlannedExercise | LoggedExercise }) {
  const today = useToday()
  const history = useApp((data) => data.training.history)
  const plannedId = 'plannedId' in exercise ? exercise.plannedId : exercise.id
  const past = performances(history, { plannedId, name: exercise.name })
  if (!past.length) return null
  const best = past
    .map((entry) => ({ ...entry, set: bestSet(entry.exercise) }))
    .filter((entry) => entry.set !== null)
    .reduce<{ set: NonNullable<ReturnType<typeof bestSet>>; date: string } | null>((top, { set, session }) => (set && (!top || estimatedMax(set) > estimatedMax(top.set)) ? { set, date: session.date } : top), null)

  return (
    <section>
      <h3>Your last workouts</h3>
      <dl className={styles.history}>
        {past
          .slice(-3)
          .reverse()
          .map(({ session, exercise: done }) => (
            <div key={session.id}>
              <dt>{relativeDay(session.date, today)}</dt>
              <dd>{describeSets(done)}</dd>
            </div>
          ))}
        {best && (
          <div>
            <dt>Best set</dt>
            <dd>
              {describeSet(best.set, 'reps')}, {relativeDay(best.date, today)}
            </dd>
          </div>
        )}
      </dl>
    </section>
  )
}
