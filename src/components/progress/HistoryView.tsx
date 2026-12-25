import { type ReactNode, useState } from 'react'
import { cx } from '../../lib/cx'
import { addDays, type DateKey, formatDate, relativeDay } from '../../lib/dates'
import { plural } from '../../lib/format'
import { useApp } from '../../state/hooks'
import { weeklyGymDays } from '../../state/insights'
import type { Note } from '../../state/types'
import { BarChart } from '../charts/BarChart'
import { CheckRow } from '../form/CheckRow'
import { Card, Empty } from '../layout/Page'
import { NoteSheet } from '../log/NoteSheet'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import history from './History.module.css'
import styles from './Progress.module.css'
import { SessionRow } from './SessionRow'

type Kind = 'workouts' | 'checks' | 'notes'
const PAGE = 12

export function HistoryView({ today }: { today: DateKey }) {
  const data = useApp((state) => state)
  const [only, setOnly] = useState<Kind | null>(null)
  const [shown, setShown] = useState(PAGE)
  const [note, setNote] = useState<Note | 'new' | null>(null)
  const weeks = weeklyGymDays(data, today)

  const entries: { key: string; kind: Kind; at: number; node: ReactNode }[] = [
    ...data.training.history.map((session) => ({ key: session.id, kind: 'workouts' as const, at: session.startedAt, node: <SessionRow session={session} showDate /> })),
    ...data.checks.map((check) => ({ key: check.id, kind: 'checks' as const, at: check.at, node: <CheckRow check={check} showDate /> })),
    ...data.notes.map((entry) => ({
      key: entry.id,
      kind: 'notes' as const,
      at: entry.at,
      node: (
        <button type="button" className={history.row} onClick={() => setNote(entry)}>
          <span className={history.icon}>
            <Icon name="note" size={20} />
          </span>
          <span className={history.text}>
            <span>
              {relativeDay(entry.date, today)}, {entry.topic} note
            </span>
            {entry.text}
          </span>
        </button>
      ),
    })),
  ]
    .filter(({ kind }) => !only || kind === only)
    .sort((a, b) => b.at - a.at)

  const filters: { kind: Kind; label: string; count: number }[] = [
    { kind: 'workouts', label: 'Workouts', count: data.training.history.length },
    ...(data.checks.length ? [{ kind: 'checks' as const, label: 'Form checks', count: data.checks.length }] : []),
    { kind: 'notes', label: 'Notes', count: data.notes.length },
  ]

  return (
    <div className={styles.columns}>
      <Card title="Gym days per week">
        <BarChart
          label={`Gym days per week over the last 12 weeks, ${weeks.at(-1)!.days} this week`}
          max={5}
          bars={weeks.map(({ monday, days, planned }) => ({
            key: monday,
            value: days,
            tick: formatDate(monday, 'dayShort'),
            title: plural(days, 'gym day'),
            detail: `${formatDate(monday, 'dayShort')} to ${formatDate(addDays(monday, 6), 'dayShort')}${planned ? `, ${planned} planned` : ''}`,
          }))}
        />
        <details className={styles.details}>
          <summary>Show as a table</summary>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Week from</th>
                <th scope="col">Gym days</th>
                <th scope="col">Planned</th>
              </tr>
            </thead>
            <tbody>
              {[...weeks].reverse().map(({ monday, days, planned }) => (
                <tr key={monday}>
                  <th scope="row">{formatDate(monday, 'full')}</th>
                  <td>{days}</td>
                  <td>{planned}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <Card
        title="Your history"
        className={styles.side}
        action={
          <Button size="sm" variant="secondary" onClick={() => setNote('new')}>
            <Icon name="plus" size={16} /> Note
          </Button>
        }
      >
        <div className={styles.filters} role="group" aria-label="Show">
          {filters.map(({ kind, label, count }) => (
            <button key={kind} type="button" aria-pressed={only === kind} className={cx(only === kind && styles.on)} onClick={() => setOnly(only === kind ? null : kind)}>
              {label} {count}
            </button>
          ))}
        </div>
        {entries.length ? (
          <ul className={styles.entries}>
            {entries.slice(0, shown).map(({ key, node }) => (
              <li key={key}>{node}</li>
            ))}
          </ul>
        ) : (
          <Empty>Workouts and notes collect here, the latest first. Changing your routine never touches them.</Empty>
        )}
        {entries.length > shown && (
          <button type="button" className={styles.more} onClick={() => setShown(shown + 3 * PAGE)}>
            Show more
          </button>
        )}
      </Card>
      {note === 'new' && <NoteSheet onClose={() => setNote(null)} />}
      {note && note !== 'new' && <NoteSheet note={note} onClose={() => setNote(null)} />}
    </div>
  )
}
