import { formatDuration } from '../../lib/dates'
import { formatNumber, plural } from '../../lib/format'
import { describeSet, describeSets } from '../../state/describe'
import { useApp } from '../../state/hooks'
import { doneSets, newBests, volumeOf } from '../../state/session'
import type { Session } from '../../state/types'
import { DemoThumb } from '../exercise/Demo'
import { Icon } from '../ui/Icon'
import styles from './Session.module.css'

/** The numbers and sets of a completed workout. */
export function SessionDetails({ session }: { session: Session }) {
  const history = useApp((data) => data.training.history)
  const bests = newBests(session, history)
  const volume = volumeOf(session.exercises)
  const facts = [
    session.endedAt && { label: 'Time', value: formatDuration((session.endedAt - session.startedAt) / 1000) },
    { label: 'Sets', value: `${doneSets(session)} of ${session.planned}` },
    volume > 0 && { label: 'Lifted', value: `${formatNumber(volume)} kg` },
  ].filter((fact) => Boolean(fact)) as { label: string; value: string }[]

  return (
    <div className={styles.details}>
      <dl className={styles.facts}>
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {bests.length > 0 && (
        <section className={styles.bests}>
          <h3>
            <Icon name="trophy" size={20} /> {plural(bests.length, 'new best', 'new bests')}
          </h3>
          <ul>
            {bests.map(({ exercise, set }) => (
              <li key={exercise.id}>
                {exercise.name} <strong>{describeSet(set, exercise.unit)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ul className={styles.log}>
        {session.exercises.map((exercise) => (
          <li key={exercise.id} data-skipped={!exercise.sets.length || undefined}>
            <DemoThumb demo={exercise.demo} className={styles.logThumb} />
            <div>
              <strong>{exercise.name}</strong>
              <p>{exercise.sets.length ? describeSets(exercise) || `${plural(exercise.sets.length, 'warm-up set')}` : 'Skipped'}</p>
              {exercise.note && <p className={styles.note}>{exercise.note}</p>}
            </div>
          </li>
        ))}
      </ul>
      {session.note && (
        <section>
          <h3>Note</h3>
          <p className={styles.note}>{session.note}</p>
        </section>
      )}
    </div>
  )
}
