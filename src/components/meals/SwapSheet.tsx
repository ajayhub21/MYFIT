import { lazy, Suspense, useState } from 'react'
import { suits } from '../../data/meals'
import type { DateKey } from '../../lib/dates'
import { formatNumber, formatPortion, formatRupees, newId } from '../../lib/format'
import { toast } from '../../lib/toast'
import { useApp, useAppDispatch, useAppStore } from '../../state/hooks'
import { asEaten } from '../../state/meals'
import { daysSlice, mealsSlice } from '../../state/slices'
import type { MealOption, MealSlot } from '../../state/types'
import type { Picked } from '../food/FoodPicker'
import { Button } from '../ui/Button'
import { TextField } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { Stepper } from '../ui/Stepper'
import styles from './SwapSheet.module.css'

const FoodPicker = lazy(() => import('../food/FoodPicker').then((module) => ({ default: module.FoodPicker })))
const { chooseMeal, editSlot, removeMeal, restoreMeals, saveMeal } = mealsSlice.actions

/** Choose what a meal slot is made of, or write down your own. */
export function SwapSheet({ slot, date, onClose }: { slot: MealSlot; date: DateKey; onClose: () => void }) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const diet = useApp((data) => data.meals.diet)
  // The latest version: meals can be edited while the sheet is open.
  const { name, time, options, chosen } = useApp((data) => data.meals.slots.find(({ id }) => id === slot.id)) ?? slot
  const [editing, setEditing] = useState<MealOption | null>(null)

  const choose = (option: MealOption) => {
    dispatch(chooseMeal({ slot: slot.id, option: option.id }))
    // Already ticked today: today's record follows.
    if (store.getState().days[date]?.eaten[slot.id]) dispatch(daysSlice.actions.tickMeal({ date, slot: slot.id, meal: asEaten(option) }))
  }

  if (editing)
    return (
      <MealEditor
        key={editing.id}
        meal={editing}
        isNew={!options.some(({ id }) => id === editing.id)}
        canDelete={options.length > 1}
        onDelete={() => {
          const before = store.getState().meals
          dispatch(removeMeal({ slot: slot.id, option: editing.id }))
          toast(`${editing.title} deleted`, { label: 'Undo', run: () => dispatch(restoreMeals(before)) })
          setEditing(null)
        }}
        onSave={(option) => {
          const isNew = !options.some(({ id }) => id === option.id)
          dispatch(saveMeal({ slot: slot.id, option }))
          if (isNew || option.id === chosen) choose(option)
          setEditing(null)
        }}
        onClose={() => setEditing(null)}
      />
    )

  return (
    <Sheet
      title={name}
      size="sm"
      onClose={onClose}
      footer={(close) => (
        <Button size="lg" onClick={close}>
          Done
        </Button>
      )}
    >
      <TextField label="Time" type="time" className={styles.time} value={time} onChange={(event) => event.target.value && dispatch(editSlot({ slot: slot.id, changes: { time: event.target.value } }))} />
      <ul className={styles.options}>
        {options
          .filter((option) => suits(option, diet) || option.id === chosen)
          .map((option) => (
            <li key={option.id}>
              <button type="button" aria-pressed={option.id === chosen} className={styles.option} onClick={() => choose(option)}>
                <span className={styles.radio} />
                <span>
                  <strong>{option.title}</strong>
                  {option.items && <span>{option.items}</span>}
                  <span className={styles.facts}>
                    {formatNumber(option.kcal)} kcal, {formatNumber(option.protein)} g protein, {formatRupees(option.cost)}
                  </span>
                </span>
              </button>
              <button type="button" className={styles.edit} aria-label={`Edit ${option.title}`} title="Edit" onClick={() => setEditing(option)}>
                <Icon name="edit" size={18} />
              </button>
            </li>
          ))}
      </ul>
      <Button variant="secondary" onClick={() => setEditing({ id: newId(), title: '', items: '', diet: 'veg', kcal: 0, protein: 0, cost: 0 })}>
        <Icon name="plus" /> Add your own meal
      </Button>
    </Sheet>
  )
}

interface MealEditorProps {
  meal: MealOption
  isNew: boolean
  canDelete: boolean
  onSave: (meal: MealOption) => void
  onDelete: () => void
  onClose: () => void
}

function MealEditor({ meal, isNew, canDelete, onSave, onDelete, onClose }: MealEditorProps) {
  const [draft, setDraft] = useState(meal)
  const [adding, setAdding] = useState(false)
  const change = (changes: Partial<MealOption>) => setDraft({ ...draft, ...changes })

  const addFood = ({ title, kcal, protein, portion }: Picked) => {
    const text = portion ? `${title} (${formatPortion(portion.amount, portion.unit)})` : title
    setDraft((before) => ({
      ...before,
      title: before.title || title,
      items: before.items ? `${before.items}, ${text}` : text,
      kcal: before.kcal + kcal,
      protein: Math.round((before.protein + protein) * 10) / 10,
    }))
  }

  if (adding)
    return (
      <Sheet
        key="foods"
        title="Add to this meal"
        tall
        onClose={() => setAdding(false)}
        footer={(close) => (
          <>
            <p className={styles.sum}>
              {draft.items || 'Nothing added yet'}
              <strong>
                {formatNumber(draft.kcal)} kcal, {formatNumber(draft.protein)} g protein
              </strong>
            </p>
            <Button size="lg" onClick={close}>
              Done
            </Button>
          </>
        )}
      >
        <Suspense>
          <FoodPicker onAdd={addFood} />
        </Suspense>
      </Sheet>
    )

  return (
    <Sheet
      title={isNew ? 'Your own meal' : 'Edit meal'}
      size="sm"
      onClose={onClose}
      footer={
        <>
          {!isNew && canDelete && (
            <Button variant="secondary" size="lg" onClick={onDelete}>
              Delete
            </Button>
          )}
          <Button size="lg" disabled={!draft.title.trim()} onClick={() => onSave({ ...draft, title: draft.title.trim(), items: draft.items.trim() })}>
            Save meal
          </Button>
        </>
      }
    >
      <div className={styles.form}>
        <TextField label="Name" placeholder="Curd rice and boiled eggs" maxLength={80} value={draft.title} onChange={(event) => change({ title: event.target.value })} />
        <div>
          <TextField label="What is in it" placeholder="1½ cups of rice, 1 cup of curd, 2 eggs" maxLength={300} value={draft.items} onChange={(event) => change({ items: event.target.value })} />
          <Button variant="secondary" className={styles.addFood} onClick={() => setAdding(true)}>
            <Icon name="search" /> Add foods from the list
          </Button>
        </div>
        <Stepper label="Calories" unit="kcal" step={10} max={5000} value={draft.kcal} onChange={(kcal) => change({ kcal })} />
        <Stepper label="Protein" unit="g" max={300} value={draft.protein} onChange={(protein) => change({ protein })} />
        <Stepper label="Cost" unit="₹" step={5} max={5000} value={draft.cost} onChange={(cost) => change({ cost })} />
      </div>
    </Sheet>
  )
}
