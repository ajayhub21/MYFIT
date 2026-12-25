import { useState } from 'react'
import { useToday } from '../../hooks/useToday'
import type { DateKey } from '../../lib/dates'
import { newId } from '../../lib/format'
import { toast } from '../../lib/toast'
import { useApp, useAppDispatch } from '../../state/hooks'
import { daysSlice } from '../../state/slices'
import { MealChecklist } from '../meals/MealChecklist'
import { Button } from '../ui/Button'
import { TextField } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import { Stepper } from '../ui/Stepper'
import styles from './Log.module.css'

/** Tick a planned meal, or add something that was not on the plan. */
export function MealSheet({ date, extraOnly, onClose }: { date?: DateKey; extraOnly?: boolean; onClose: () => void }) {
  const today = useToday()
  const day = date ?? today
  const dispatch = useAppDispatch()
  const slots = useApp((data) => data.meals.slots)
  const [title, setTitle] = useState('')
  const [kcal, setKcal] = useState<number | null>(null)
  const [protein, setProtein] = useState<number | null>(null)

  const add = () => {
    const id = newId()
    dispatch(daysSlice.actions.addExtra({ date: day, meal: { id, title: title.trim(), kcal: kcal ?? 0, protein: protein ?? 0, cost: 0 } }))
    toast(`Added ${title.trim()}`, { label: 'Undo', run: () => dispatch(daysSlice.actions.removeExtra({ date: day, id })) })
  }

  return (
    <Sheet title="Log a meal" onClose={onClose}>
      {!extraOnly && <MealChecklist slots={slots} date={day} />}
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault()
          if (!title.trim()) return
          add()
          event.currentTarget.closest('dialog')?.close()
        }}
      >
        <h3 className={styles.subtitle}>{extraOnly ? 'What did you have?' : 'Something else'}</h3>
        <TextField label="Food" placeholder="Two samosas" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} />
        <div className={styles.pair}>
          <Stepper label="Calories" unit="kcal" value={kcal} step={10} max={5000} start={100} onChange={setKcal} onClear={() => setKcal(null)} />
          <Stepper label="Protein" unit="g" value={protein} max={300} start={5} onChange={setProtein} onClear={() => setProtein(null)} />
        </div>
        <Button type="submit" size="lg" disabled={!title.trim()}>
          Add food
        </Button>
      </form>
    </Sheet>
  )
}
