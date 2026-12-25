import { lazy, Suspense, useState } from 'react'
import { useToday } from '../../hooks/useToday'
import type { DateKey } from '../../lib/dates'
import { formatNumber, formatPortion, newId, plural } from '../../lib/format'
import { toast } from '../../lib/toast'
import { useApp, useAppDispatch } from '../../state/hooks'
import { daysSlice } from '../../state/slices'
import type { Picked } from '../food/FoodPicker'
import { MealChecklist } from '../meals/MealChecklist'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import styles from './Log.module.css'

/** Loaded when it is needed, because of the long list of foods. */
const FoodPicker = lazy(() => import('../food/FoodPicker').then((module) => ({ default: module.FoodPicker })))

/** Tick a planned meal, or add food that is not on the plan. */
export function MealSheet({ date, extraOnly, onClose }: { date?: DateKey; extraOnly?: boolean; onClose: () => void }) {
  const today = useToday()
  const day = date ?? today
  const dispatch = useAppDispatch()
  const slots = useApp((data) => data.meals.slots)
  const extras = useApp((data) => data.days[day]?.extras)
  const [added, setAdded] = useState<string[]>([])
  const latest = (extras ?? []).filter(({ id }) => added.includes(id))

  const add = (meal: Picked) => {
    const id = newId()
    dispatch(daysSlice.actions.addExtra({ date: day, meal: { ...meal, id } }))
    setAdded((ids) => [...ids, id])
    toast(`Added ${meal.title}${meal.portion ? `, ${formatPortion(meal.portion.amount, meal.portion.unit)}` : ''}`, { label: 'Undo', run: () => dispatch(daysSlice.actions.removeExtra({ date: day, id })) })
  }

  return (
    <Sheet
      title={extraOnly ? 'Add food' : 'Log a meal'}
      tall
      onClose={onClose}
      footer={(close) => (
        <>
          {latest.length > 0 && (
            <p className={styles.added}>
              {plural(latest.length, 'food')} added
              <strong>{formatNumber(latest.reduce((sum, { kcal }) => sum + kcal, 0))} kcal</strong>
            </p>
          )}
          <Button size="lg" onClick={close}>
            Done
          </Button>
        </>
      )}
    >
      {!extraOnly && (
        <>
          <MealChecklist slots={slots} date={day} />
          <h3 className={styles.subtitle}>Something else</h3>
        </>
      )}
      <Suspense fallback={<p className={styles.hint}>Loading the food list…</p>}>
        <FoodPicker onAdd={add} />
      </Suspense>
    </Sheet>
  )
}
