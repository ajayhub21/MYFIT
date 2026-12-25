import { useState } from 'react'
import { addDays, type DateKey, formatDate, relativeDay } from '../../lib/dates'
import { formatKg, formatSigned } from '../../lib/format'
import { toast } from '../../lib/toast'
import { useApp, useAppDispatch } from '../../state/hooks'
import { gainAdvice, reachesTarget } from '../../state/insights'
import { weightTrend } from '../../state/plan'
import { bodySlice } from '../../state/slices'
import { LineChart } from '../charts/LineChart'
import { Card, Empty } from '../layout/Page'
import { WeightSheet } from '../log/WeightSheet'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Menu } from '../ui/Menu'
import { Segmented } from '../ui/Segmented'
import styles from './Progress.module.css'

const ranges = [
  { value: '30', label: '1 month' },
  { value: '91', label: '3 months' },
  { value: 'all', label: 'All' },
] as const

const removeWeighIn = bodySlice.actions.removeWeighIn

export function WeightView({ today }: { today: DateKey }) {
  const dispatch = useAppDispatch()
  const body = useApp((data) => data.body)
  const target = useApp((data) => data.settings.target)
  const [range, setRange] = useState<(typeof ranges)[number]['value']>('91')
  const [weighing, setWeighing] = useState<DateKey | true | null>(null)
  const [all, setAll] = useState(false)

  const trend = weightTrend(body, target)
  const sheet = weighing && <WeightSheet date={weighing === true ? undefined : weighing} onClose={() => setWeighing(null)} />
  if (!trend)
    return (
      <Card title="Body weight">
        <Empty action={<Button onClick={() => setWeighing(true)}>Add your weight</Button>}>Your weight will show here as a line towards {formatKg(target)}. Weigh yourself in the morning, before eating, about twice a week.</Empty>
        {sheet}
      </Card>
    )

  const from = range === 'all' ? '' : addDays(today, -Number(range))
  const inRange = body.filter(({ date }) => date >= from)
  // An old last entry is better than an empty chart.
  const points = (inRange.length ? inRange : body.slice(-1)).map(({ date, kg }) => ({ date, value: kg }))
  const day = reachesTarget(trend, today)
  const advice = gainAdvice(trend)
  const rows = body.map((entry, i) => ({ ...entry, change: i ? entry.kg - body[i - 1].kg : null })).reverse()

  return (
    <div className={styles.columns}>
      <Card
        title="Body weight"
        action={
          <Button size="sm" onClick={() => setWeighing(true)}>
            <Icon name="plus" size={16} /> Add weight
          </Button>
        }
      >
        <dl className={styles.numbers}>
          <div>
            <dt>Now</dt>
            <dd>{formatKg(trend.latest)}</dd>
          </div>
          <div>
            <dt>{trend.left > 0 ? 'To go' : 'Past the target'}</dt>
            <dd>{formatKg(Math.abs(trend.left))}</dd>
          </div>
          <div>
            <dt>A week</dt>
            <dd>{trend.perWeek === null ? '–' : `${formatSigned(trend.perWeek)} kg`}</dd>
          </div>
        </dl>
        <Segmented label="Time" hideLabel options={ranges} value={range} onChange={setRange} className={styles.range} />
        <LineChart label={`Body weight from ${formatDate(points[0].date, 'day')} to ${formatDate(points.at(-1)!.date, 'day')}, now ${formatKg(trend.latest)}`} points={points} format={formatKg} target={{ value: target, label: `Target ${formatKg(target)}` }} />
        <p className={styles.caption}>
          {day ? `At this pace you reach ${formatKg(target)} around ${formatDate(day, 'month')}.` : points.length === 1 ? 'Add your weight on another day to see a line.' : trend.left > 0 ? 'A date for your target shows once your weight is rising steadily.' : 'Target reached.'}
        </p>
      </Card>

      <div className={styles.side}>
        <Card title={advice.title}>
          <p>{advice.text}</p>
        </Card>
        <Card title="Weigh-ins">
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Weight</th>
                <th scope="col">Change</th>
                <th>
                  <span className="visually-hidden">Options</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(all ? rows : rows.slice(0, 6)).map(({ date, kg, change }) => (
                <tr key={date}>
                  <th scope="row">{relativeDay(date, today)}</th>
                  <td>{formatKg(kg)}</td>
                  <td>{change === null ? '' : Math.abs(change) < 0.05 ? '0' : formatSigned(change)}</td>
                  <td>
                    <Menu
                      label={`Options for ${formatDate(date, 'day')}`}
                      items={[
                        { label: 'Correct', icon: 'edit', onSelect: () => setWeighing(date) },
                        {
                          label: 'Delete',
                          icon: 'trash',
                          danger: true,
                          onSelect: () => {
                            dispatch(removeWeighIn(date))
                            toast('Weigh-in deleted', { label: 'Undo', run: () => dispatch(bodySlice.actions.weighIn({ date, kg })) })
                          },
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 6 && (
            <button type="button" className={styles.more} onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${rows.length}`}
            </button>
          )}
        </Card>
      </div>
      {sheet}
    </div>
  )
}
