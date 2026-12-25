import type { DateKey } from '../../lib/dates'
import { cx } from '../../lib/cx'
import { formatNumber } from '../../lib/format'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { chosenMeal } from '../../state/meals'
import type { MealSlot } from '../../state/types'
import { Icon } from '../ui/Icon'
import styles from './MealChecklist.module.css'

/** The meals of a day. Tap a row to tick it off. */
export function MealChecklist({ slots, date }: { slots: MealSlot[]; date: DateKey }) {
  const eaten = useApp((data) => data.days[date]?.eaten)
  const { tickMeal } = useActions()
  return (
    <ul className={styles.list}>
      {slots.map((slot) => {
        const done = eaten?.[slot.id]
        const meal = done ?? chosenMeal(slot)
        return (
          <li key={slot.id}>
            <label className={cx(styles.row, done && styles.done)}>
              <input type="checkbox" checked={Boolean(done)} onChange={(event) => tickMeal(date, slot, event.target.checked)} />
              <span className={styles.box} aria-hidden="true">
                <Icon name="check" size={16} strokeWidth={2.6} />
              </span>
              <span className={styles.text}>
                <span className={styles.name}>
                  {slot.name}
                  {slot.optional && <span className={styles.optional}> (optional)</span>}
                </span>
                <span className={styles.meal}>{meal.title}</span>
              </span>
              <span className={styles.kcal}>{formatNumber(meal.kcal)} kcal</span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}
