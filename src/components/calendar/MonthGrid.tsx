import { type KeyboardEvent, useEffect, useRef } from 'react'
import { usePhotos } from '../../hooks/usePhotos'
import { addDays, type DateKey, formatDate, formatMonth, monthGrid, monthOf, weekdays } from '../../lib/dates'
import { describeDay } from '../../state/describe'
import { useAllData } from '../../state/hooks'
import { dayRecord } from '../../state/plan'
import { DayMark } from './DayMark'
import styles from './MonthGrid.module.css'

const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/** A month of gym days. Arrow keys move from day to day. */
export function MonthGrid({ month, today, selected, onSelect }: { month: string; today: DateKey; selected: DateKey; onSelect: (date: DateKey) => void }) {
  const data = useAllData()
  const withPhoto = new Set(usePhotos()?.map(({ date }) => date))
  const tableRef = useRef<HTMLTableElement>(null)
  const keyboard = useRef(false)

  useEffect(() => {
    if (!keyboard.current) return
    keyboard.current = false
    tableRef.current?.querySelector<HTMLElement>(`[data-date="${selected}"]`)?.focus()
  }, [selected])

  const onKeyDown = (event: KeyboardEvent) => {
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    keyboard.current = true
    onSelect(addDays(selected, step))
  }

  return (
    <table ref={tableRef} className={styles.month} onKeyDown={onKeyDown}>
      <caption className="visually-hidden">{formatMonth(month)}</caption>
      <thead>
        <tr>
          {weekdays.map((name) => (
            <th key={name} scope="col" abbr={name}>
              {name.slice(0, 3)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthGrid(month).map((week) => (
          <tr key={week[0]}>
            {week.map((date) => {
              const record = dayRecord(data, date, today)
              return (
                <td key={date}>
                  <button
                    type="button"
                    data-date={date}
                    data-outside={monthOf(date) !== month || undefined}
                    aria-current={date === today ? 'date' : undefined}
                    aria-pressed={date === selected}
                    aria-label={`${formatDate(date, 'weekday')} ${formatDate(date, 'day')}: ${describeDay(record)}`}
                    tabIndex={date === selected ? 0 : -1}
                    onClick={() => onSelect(date)}
                  >
                    <span>{Number(date.slice(8))}</span>
                    <DayMark status={record.status} size={26} />
                    {withPhoto.has(date) && <i className={styles.photo} />}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
