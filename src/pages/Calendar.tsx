import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { DayDetails } from '../components/calendar/DayDetails'
import { DayMark } from '../components/calendar/DayMark'
import { MonthGrid } from '../components/calendar/MonthGrid'
import { Card, Page } from '../components/layout/Page'
import { Icon } from '../components/ui/Icon'
import { useToday } from '../hooks/useToday'
import { addMonths, type DateKey, formatMonth, isDateKey, monthGrid, monthOf } from '../lib/dates'
import { plural } from '../lib/format'
import { statusNames } from '../state/describe'
import { useAllData } from '../state/hooks'
import { type DayStatus, dayRecord, gymDaysIn } from '../state/plan'
import styles from './Calendar.module.css'

const legend: DayStatus[] = ['trained', 'recovered', 'planned', 'missed', 'rest']

export default function Calendar() {
  const today = useToday()
  const data = useAllData()
  const [params, setParams] = useSearchParams()
  const asked = params.get('date')
  const selected = isDateKey(asked) ? asked : today
  const [month, setMonth] = useState(monthOf(selected))

  const dates = monthGrid(month)
    .flat()
    .filter((date) => monthOf(date) === month)
  const gymDays = gymDaysIn(data, dates)
  const missed = dates.filter((date) => dayRecord(data, date, today).status === 'missed').length

  const select = (date: DateKey) => {
    setMonth(monthOf(date))
    setParams({ date }, { replace: true, preventScrollReset: true })
  }

  return (
    <Page title="Calendar" className={styles.layout}>
      <Card className={styles.month}>
        <header className={styles.head}>
          <h2 aria-live="polite">{formatMonth(month)}</h2>
          {(month !== monthOf(today) || selected !== today) && (
            <button type="button" className={styles.today} onClick={() => select(today)}>
              Today
            </button>
          )}
          <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
            <Icon name="chevronLeft" size={22} />
          </button>
          <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month">
            <Icon name="chevronRight" size={22} />
          </button>
        </header>
        <p className={styles.summary}>
          <strong>{plural(gymDays, 'gym day')}</strong>
          {missed > 0 && `, ${missed} missed`}
        </p>
        <MonthGrid month={month} today={today} selected={selected} onSelect={select} />
        <ul className={styles.legend} aria-label="What the marks mean">
          {legend.map((status) => (
            <li key={status}>
              <DayMark status={status} size={18} /> {statusNames[status]}
            </li>
          ))}
          <li>
            <i className={styles.photo} /> Photo
          </li>
        </ul>
      </Card>
      <DayDetails date={selected} today={today} />
    </Page>
  )
}
