import { useToday } from '../../hooks/useToday'
import { addDays, type DateKey, formatDate, relativeDay } from '../../lib/dates'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { planFor, swapDates } from '../../state/plan'
import { routineSlice } from '../../state/slices'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import styles from './List.module.css'

/** Moves the workout of one date to another. The two days swap, and the weekly routine stays the same. */
export function MoveDateSheet({ from, onClose }: { from: DateKey; onClose: () => void }) {
  const today = useToday()
  const routine = useApp((data) => data.routine)
  const { changeRoutine } = useActions()
  const { name } = planFor(routine, from)
  const dates = Array.from({ length: 14 }, (_, i) => addDays(today, i)).filter((date) => date !== from)

  return (
    <Sheet title={`Move ${name}`} size="sm" onClose={onClose}>
      <p className={styles.hint}>Planned for {relativeDay(from, today)}. Choose its new date, and the two days swap. Your weekly routine stays as it is.</p>
      <ul className={styles.list}>
        {dates.map((date) => {
          const plan = planFor(routine, date)
          return (
            <li key={date}>
              <button
                type="button"
                className={styles.choice}
                onClick={(event) => {
                  changeRoutine(`${name} moved to ${formatDate(date, 'weekday')}`, (dispatch) => dispatch(routineSlice.actions.planDates(swapDates(routine, from, date))))
                  event.currentTarget.closest('dialog')?.close()
                }}
              >
                <span className={styles.text}>
                  <strong>{relativeDay(date, today)}</strong>
                  <span>{plan.workout ? plan.name : 'Rest day'}</span>
                </span>
                <Icon name="swap" />
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
