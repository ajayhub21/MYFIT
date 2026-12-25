import { useState } from 'react'
import { useGoal } from '../../hooks/useGoal'
import type { DateKey } from '../../lib/dates'
import { formatLitres, formatNumber, formatPortion } from '../../lib/format'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { eaten } from '../../state/meals'
import { Card } from '../layout/Page'
import { MealSheet } from '../log/MealSheet'
import { MealChecklist } from '../meals/MealChecklist'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'
import styles from './MealsCard.module.css'

export function MealsCard({ today }: { today: DateKey }) {
  const meals = useApp((data) => data.meals)
  const day = useApp((data) => data.days[today])
  const waterGoal = useApp((data) => data.settings.waterGoal)
  const goal = useGoal()
  const { drink } = useActions()
  const [adding, setAdding] = useState(false)
  const had = eaten(day)
  const water = day?.water ?? 0

  return (
    <Card title="Today’s meals" className={styles.card}>
      <p className={styles.total}>
        <strong>{formatNumber(had.kcal)}</strong> of {formatNumber(goal.kcal)} kcal, <strong>{formatNumber(had.protein)}</strong> of {formatNumber(goal.protein)} g protein
      </p>
      <Meter label="Calories today" value={had.kcal} max={goal.kcal} valueText={`${formatNumber(had.kcal)} of ${formatNumber(goal.kcal)} kilocalories`} />
      <MealChecklist slots={meals.slots} date={today} />
      {day?.extras.map((extra) => (
        <p key={extra.id} className={styles.extra}>
          <span>
            {extra.title}
            {extra.portion && `, ${formatPortion(extra.portion.amount, extra.portion.unit)}`}
          </span>
          <span>{formatNumber(extra.kcal)} kcal</span>
        </p>
      ))}
      <button type="button" className={styles.add} onClick={() => setAdding(true)}>
        <Icon name="plus" size={18} /> Something else
      </button>
      <div className={styles.water}>
        <Icon name="drop" size={22} />
        <span>
          <strong>Water</strong>
          {formatLitres(water)} of {formatLitres(waterGoal)}
          <Meter label="Water today" value={water} max={waterGoal} />
        </span>
        <button type="button" onClick={() => drink(today, 250)} aria-label="Drink 250 ml">
          + 250 ml
        </button>
      </div>
      {adding && <MealSheet extraOnly onClose={() => setAdding(false)} />}
    </Card>
  )
}
