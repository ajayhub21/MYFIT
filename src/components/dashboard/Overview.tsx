import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link } from 'react-router'
import { type DateKey, formatDate, formatDuration, monthGrid, monthOf, relativeDay, weekOf } from '../../lib/dates'
import { formatKg, formatSigned, plural } from '../../lib/format'
import { describeDay } from '../../state/describe'
import { useAllData } from '../../state/hooks'
import { consistency, dayRecord, gymDaysIn, nextWorkout, weekProgress, weightTrend } from '../../state/plan'
import { doneSets } from '../../state/session'
import { DayMark } from '../calendar/DayMark'
import { WeightSheet } from '../log/WeightSheet'
import { Meter } from '../ui/Meter'
import styles from './Overview.module.css'

function Tile({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.tile}>
      <h3>{label}</h3>
      <p className={styles.value}>{value}</p>
      {children && <div className={styles.note}>{children}</div>}
    </div>
  )
}

/** The numbers that matter, the week at a glance, and the last and next workouts. */
export function Overview({ today }: { today: DateKey }) {
  const data = useAllData()
  const [weighing, setWeighing] = useState(false)
  const { body, settings, training, routine } = data

  const trend = weightTrend(body, settings.target)
  const start = body[0]?.kg
  const month = monthOf(today)
  const gymDays = gymDaysIn(data, monthGrid(month).flat().filter((date) => monthOf(date) === month))
  const share = consistency(data, today)
  const week = weekProgress(data, today)
  const last = training.history.at(-1)
  const next = nextWorkout(routine, today)

  return (
    <section aria-label="Overview" className={styles.grid}>
      <Tile label="Body weight" value={trend ? formatKg(trend.latest) : '–'}>
        {trend ? (
          trend.perWeek === null ? (
            `Weighed ${relativeDay(body.at(-1)!.date, today).replace(/^[TY]/, (letter) => letter.toLowerCase())}`
          ) : (
            `${formatSigned(trend.perWeek)} kg a week`
          )
        ) : (
          <button type="button" className={styles.link} onClick={() => setWeighing(true)}>
            Add your weight
          </button>
        )}
      </Tile>
      <Tile label="Target" value={formatKg(settings.target)}>
        {trend && start !== undefined ? (
          <>
            {trend.left > 0 ? `${formatKg(trend.left)} to go` : 'Reached'}
            <Meter label="Progress to your target weight" value={trend.latest - start} max={settings.target - start} className={styles.meter} />
          </>
        ) : (
          'Slow and steady'
        )}
      </Tile>
      <Tile label="Gym this month" value={plural(gymDays, 'day')} />
      <Tile label="Consistency" value={share === null ? '–' : `${Math.round(share * 100)}%`}>
        {share === null ? 'Starts with your first planned day' : 'of planned workouts, last 4 weeks'}
      </Tile>

      <div className={styles.week}>
        <h3>
          This week
          <span>
            {week.done} of {plural(week.planned, 'workout')}
          </span>
        </h3>
        <ol>
          {weekOf(today).map((date) => {
            const record = dayRecord(data, date, today)
            return (
              <li key={date}>
                <Link to={`/calendar?date=${date}`} aria-current={date === today ? 'date' : undefined} aria-label={`${formatDate(date, 'weekday')}: ${describeDay(record)}`}>
                  <span aria-hidden="true">{formatDate(date, 'weekdayShort')}</span>
                  <DayMark status={record.status} />
                </Link>
              </li>
            )
          })}
        </ol>
      </div>

      <div className={styles.tile}>
        <h3>Last workout</h3>
        {last ? (
          <>
            <p className={styles.name}>{last.name}</p>
            <p className={styles.note}>
              {relativeDay(last.date, today)}, {plural(doneSets(last), 'set')}
              {last.endedAt && ` in ${formatDuration((last.endedAt - last.startedAt) / 1000)}`}
            </p>
          </>
        ) : (
          <p className={styles.note}>Nothing yet. Your first one will show here.</p>
        )}
      </div>
      <div className={styles.tile}>
        <h3>Next workout</h3>
        {next ? (
          <>
            <p className={styles.name}>{next.plan.name}</p>
            <p className={styles.note}>{relativeDay(next.date, today)}</p>
          </>
        ) : (
          <p className={styles.note}>Nothing planned for the next two weeks.</p>
        )}
      </div>
      {weighing && <WeightSheet onClose={() => setWeighing(false)} />}
    </section>
  )
}
