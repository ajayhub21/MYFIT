import { useMemo, useState } from 'react'
import { cx } from '../../lib/cx'
import { type DateKey, formatDate, relativeDay } from '../../lib/dates'
import { formatLoad, formatNumber } from '../../lib/format'
import { describeSet, unitNames } from '../../state/describe'
import { useApp } from '../../state/hooks'
import { type Strength, type StrengthPoint, strengthOf } from '../../state/insights'
import { LineChart } from '../charts/LineChart'
import { DemoThumb } from '../exercise/Demo'
import { Card, Empty } from '../layout/Page'
import { Button } from '../ui/Button'
import styles from './Progress.module.css'

const percent = (share: number) => `${share > 0 ? '+' : share < 0 ? '−' : ''}${Math.round(Math.abs(share) * 100)}%`

export function StrengthView({ today }: { today: DateKey }) {
  const history = useApp((data) => data.training.history)
  const list = useMemo(() => strengthOf(history), [history])
  const [key, setKey] = useState<string | null>(null)
  // Start with something worth looking at: the exercise with the most entries.
  const chosen = list.find((entry) => entry.key === key) ?? list.reduce<Strength | undefined>((top, entry) => (!top || entry.points.length > top.points.length ? entry : top), undefined)

  if (!chosen)
    return (
      <Card title="Strength">
        <Empty action={<Button href="#/workouts">See your workouts</Button>}>After your first workout, every exercise gets its own line here, so you can see the weights go up.</Empty>
      </Card>
    )

  const { points, unit, weighted, change, name } = chosen
  const best = points.reduce((top, point) => (point.value > top.value ? point : top))
  const format = (value: number) => (weighted ? `${formatNumber(value)} kg` : `${formatNumber(value)} ${unitNames[unit]}`)
  const show = ({ set }: StrengthPoint) => describeSet(set, unit)

  return (
    <div className={styles.columns}>
      <Card title={name}>
        <dl className={styles.numbers}>
          <div>
            <dt>Best set</dt>
            <dd>{show(best)}</dd>
          </div>
          <div>
            <dt>Since the start</dt>
            <dd>{change === null ? '–' : percent(change)}</dd>
          </div>
        </dl>
        <LineChart
          key={chosen.key}
          label={`${name}, ${weighted ? 'estimated one-rep maximum' : `most ${unitNames[unit]}`} per workout`}
          points={points.map((point) => ({ date: point.date, value: point.value, detail: weighted ? `from ${show(point)}` : undefined }))}
          format={format}
        />
        <p className={styles.caption}>
          {weighted
            ? 'Estimated one-rep maximum, worked out from your best set of the day. More reps with the same weight count as progress too.'
            : `The most ${unitNames[unit]} in one set. Add a weight in your workout to follow that instead.`}
        </p>
        <details className={styles.details}>
          <summary>Every workout</summary>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Best set</th>
                {weighted && <th scope="col">Estimated max</th>}
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((point) => (
                <tr key={point.date}>
                  <th scope="row">{formatDate(point.date, 'full')}</th>
                  <td>{show(point)}</td>
                  {weighted && <td>{formatLoad(Math.round(point.value * 2) / 2)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <Card title="All exercises" className={styles.side}>
        <ul className={styles.picks}>
          {list.map((entry) => {
            const latest = entry.points.at(-1)!
            return (
              <li key={entry.key}>
                <button
                  type="button"
                  aria-pressed={entry === chosen}
                  onClick={() => {
                    setKey(entry.key)
                    window.scrollTo({ top: 0 })
                  }}
                >
                  <DemoThumb demo={entry.demo} className={styles.thumb} />
                  <span>
                    <strong>{entry.name}</strong>
                    {show(latest)}, {relativeDay(latest.date, today)}
                  </span>
                  <span className={cx(styles.change, entry.change !== null && entry.change > 0 && styles.up)}>{entry.change === null ? 'New' : percent(entry.change)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}
