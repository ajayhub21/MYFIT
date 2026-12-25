import { type ReactNode, useId, useMemo, useRef, useState } from 'react'
import { type Food, asMeal, gramsOf, unitsOf } from '../../data/foods'
import { readWish, searchFoods } from '../../data/foodSearch'
import { foodTable } from '../../data/foodTable'
import { suits } from '../../data/meals'
import { useToday } from '../../hooks/useToday'
import { formatNumber, formatPortion } from '../../lib/format'
import { useApp } from '../../state/hooks'
import { habits } from '../../state/meals'
import type { EatenMeal, Portion } from '../../state/types'
import { Button } from '../ui/Button'
import { TextField } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Stepper } from '../ui/Stepper'
import styles from './Food.module.css'

export type Picked = EatenMeal & { portion?: Portion }

const foods = new Map(foodTable.map((food) => [food.id, food]))
/** Shown before anything was eaten that is not on the meal plan. */
const usual = ['idli', 'dosa', 'boiled-egg', 'rice', 'chapati', 'chicken-curry', 'sambar', 'curd', 'banana', 'milk', 'coffee', 'tea']

type Amount = Omit<Portion, 'food'>
const firstAmount = (food: Food): Amount => ({ unit: food.units[0][0], amount: 1 })
const isWeight = (unit: string) => unit === 'g' || unit === 'ml'

/** Search a food, say how much, add it. Calories and protein are filled in. */
export function FoodPicker({ onAdd }: { onAdd: (meal: Picked) => void }) {
  const today = useToday()
  const diet = useApp((data) => data.meals.diet)
  const days = useApp((data) => data.days)
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [byHand, setByHand] = useState(false)
  const fieldRef = useRef<HTMLInputElement>(null)
  const id = useId()

  const eaten = useMemo(() => habits(days, today), [days, today])
  const wish = readWish(typed)
  const searching = Boolean(wish.text.trim())

  // The amount of the last time is the best guess for this time.
  const usualAmount = (food: Food): Amount => {
    const last = eaten.find(({ meal }) => meal.portion?.food === food.id)?.meal.portion
    const amount = last && unitsOf(food).some(([unit]) => unit === last.unit) ? { unit: last.unit, amount: last.amount } : firstAmount(food)
    if (!wish.amount) return amount
    const unit = unitsOf(food).find(([name]) => name === wish.unit || (wish.unit === 'g' && name === 'ml'))?.[0]
    return { unit: unit ?? (isWeight(amount.unit) ? food.units[0][0] : amount.unit), amount: wish.amount }
  }

  const found = searching
    ? searchFoods(foodTable, wish.text, { diet, often: new Map(eaten.flatMap(({ meal, score }) => (meal.portion ? [[meal.portion.food, Math.min(score / 5, 1)]] : []))) })
    : []
  const own = eaten.filter(({ meal }) => !meal.portion && (!searching || meal.title.toLowerCase().includes(wish.text.trim().toLowerCase())))

  const add = (meal: Picked) => {
    onAdd(meal)
    setOpen(null)
    setTyped('')
    setByHand(false)
  }

  const foodRow = (food: Food) => (
    <FoodRow key={food.id} food={food} amount={usualAmount(food)} open={open === food.id} onToggle={() => setOpen(open === food.id ? null : food.id)} onAdd={(amount) => add(asMeal(food, amount))} />
  )
  const ownRow = ({ title, kcal, protein, cost }: EatenMeal) => (
    <Row key={title} title={title} facts={<Facts {...{ kcal, protein }} />} addLabel={`Add ${title}`} onAdd={() => add({ title, kcal, protein, cost })} />
  )
  const often = eaten.slice(0, 8).filter(({ meal }) => !meal.portion || foods.has(meal.portion.food))
  const common = usual
    .filter((name) => !often.some(({ meal }) => meal.portion?.food === name))
    .map((name) => foods.get(name)!)
    .filter((food) => suits(food, diet))
    .slice(0, 8 - often.length)

  if (byHand) return <ByHand name={wish.text.trim()} onAdd={add} onBack={() => setByHand(false)} />

  return (
    <div className={styles.picker}>
      <div className={styles.search}>
        <label htmlFor={id} className="visually-hidden">
          Search a food
        </label>
        <Icon name="search" size={20} />
        <input
          ref={fieldRef}
          id={id}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Search a food, like 3 idli"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value)
            setOpen(null)
          }}
          onKeyDown={(event) => {
            // The keyboard's Search key opens the best match and hides the keyboard.
            if (event.key !== 'Enter') return
            event.preventDefault()
            if (found.length) setOpen(found[0].id)
            fieldRef.current?.blur()
          }}
        />
        {typed && (
          <button
            type="button"
            aria-label="Clear the search"
            onClick={() => {
              setTyped('')
              fieldRef.current?.focus()
            }}
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>

      {searching ? (
        <>
          <p className="visually-hidden" role="status">
            {found.length + own.length ? `${found.length + own.length} foods found` : 'Nothing found'}
          </p>
          <ul className={styles.foods}>
            {own.map(({ meal }) => ownRow(meal))}
            {found.map(foodRow)}
          </ul>
          {!found.length && !own.length && <p className={styles.quiet}>“{wish.text.trim()}” is not in the list. Try another name, or enter it yourself.</p>}
        </>
      ) : (
        <>
          {often.length > 0 && (
            <>
              <h3 className={styles.title}>Eaten often</h3>
              <ul className={styles.foods}>{often.map(({ meal }) => (meal.portion ? foodRow(foods.get(meal.portion.food)!) : ownRow(meal)))}</ul>
            </>
          )}
          {common.length > 0 && (
            <>
              <h3 className={styles.title}>Common foods</h3>
              <ul className={styles.foods}>{common.map(foodRow)}</ul>
            </>
          )}
        </>
      )}

      <button type="button" className={styles.byHand} onClick={() => setByHand(true)}>
        Not in the list? Enter it yourself
      </button>
    </div>
  )
}

const Facts = ({ kcal, protein }: { kcal: number; protein: number }) => (
  <>
    {formatNumber(kcal)} kcal, {formatNumber(protein)} g protein
  </>
)

function Row({ title, facts, addLabel, onAdd, open, onToggle, children }: { title: string; facts: ReactNode; addLabel: string; onAdd: () => void; open?: boolean; onToggle?: () => void; children?: ReactNode }) {
  const text = (
    <>
      <strong>{title}</strong> <span>{facts}</span>
    </>
  )
  return (
    <li className={styles.food} data-open={open || undefined}>
      <div className={styles.row}>
        {onToggle ? (
          <button type="button" className={styles.name} aria-expanded={open} onClick={onToggle}>
            {text}
          </button>
        ) : (
          <div className={styles.name}>{text}</div>
        )}
        {!open && (
          <button type="button" className={styles.add} aria-label={addLabel} title={addLabel} onClick={onAdd}>
            <Icon name="plus" size={20} />
          </button>
        )}
      </div>
      {open && children}
    </li>
  )
}

function FoodRow({ food, amount, open, onToggle, onAdd }: { food: Food; amount: Amount; open: boolean; onToggle: () => void; onAdd: (amount: Amount) => void }) {
  const { kcal, protein } = asMeal(food, amount)
  const text = formatPortion(amount.amount, amount.unit)
  return (
    <Row
      title={food.name}
      facts={
        <>
          {text}
          {!isWeight(amount.unit) && ` (${formatPortion(Math.round(gramsOf(food, amount)), food.liquid ? 'ml' : 'g')})`}: <Facts {...{ kcal, protein }} />
        </>
      }
      addLabel={`Add ${food.name}, ${text}`}
      onAdd={() => onAdd(amount)}
      open={open}
      onToggle={onToggle}
    >
      <HowMuch food={food} start={amount} onAdd={onAdd} />
    </Row>
  )
}

/** Choose a unit and an amount, and see what it adds up to. */
export function HowMuch({ food, start, action = 'Add', onAdd }: { food: Food; start: Amount; action?: string; onAdd: (amount: Amount) => void }) {
  const [{ unit, amount }, setAmount] = useState(start)
  const name = useId()
  const units = unitsOf(food)
  const total = asMeal(food, { unit, amount })
  // Pieces are counted, bowls and cups are halved, weights go in tens.
  const step = isWeight(unit) ? 10 : gramsOf(food, { unit, amount: 1 }) >= 100 ? 0.5 : 1

  const choose = (next: string) => {
    const grams = gramsOf(food, { unit, amount })
    setAmount({ unit: next, amount: isWeight(next) ? Math.round(grams) : isWeight(unit) ? Math.max(0.5, Math.round((grams / gramsOf(food, { unit: next, amount: 1 })) * 2) / 2) : amount })
  }

  return (
    <div className={styles.amount}>
      <fieldset className={styles.units}>
        <legend className="visually-hidden">Measured in</legend>
        {units.map(([option, grams]) => (
          <label key={option}>
            <input type="radio" name={name} checked={option === unit} onChange={() => choose(option)} />
            <span>
              {isWeight(option) ? (option === 'g' ? 'grams' : 'ml') : option}
              {!isWeight(option) && (
                <small>
                  {grams} {food.liquid ? 'ml' : 'g'}
                </small>
              )}
            </span>
          </label>
        ))}
      </fieldset>
      <Stepper label="How much" hideLabel unit={formatPortion(amount, unit).replace(/^\S+ /, '')} value={amount} step={step} min={isWeight(unit) ? 1 : 0.25} max={isWeight(unit) ? 3000 : 100} onChange={(value) => setAmount({ unit, amount: value })} />
      <p className={styles.total} aria-live="polite">
        <strong>{formatNumber(total.kcal)}</strong> kcal, <strong>{formatNumber(total.protein)}</strong> g protein
      </p>
      <Button size="lg" onClick={() => onAdd({ unit, amount })}>
        {action}
      </Button>
    </div>
  )
}

function ByHand({ name, onAdd, onBack }: { name: string; onAdd: (meal: Picked) => void; onBack: () => void }) {
  const [title, setTitle] = useState(name)
  const [kcal, setKcal] = useState<number | null>(null)
  const [protein, setProtein] = useState<number | null>(null)
  return (
    <form
      className={styles.own}
      onSubmit={(event) => {
        event.preventDefault()
        if (title.trim()) onAdd({ title: title.trim(), kcal: kcal ?? 0, protein: protein ?? 0, cost: 0 })
      }}
    >
      <button type="button" className={styles.byHand} onClick={onBack}>
        Back to the list
      </button>
      <TextField autoFocus label="Name" placeholder="Amma’s special kurma" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} />
      <div className={styles.pair}>
        <Stepper label="Calories" unit="kcal" value={kcal} step={10} max={5000} start={100} onChange={setKcal} onClear={() => setKcal(null)} />
        <Stepper label="Protein" unit="g" value={protein} max={300} start={5} onChange={setProtein} onClear={() => setProtein(null)} />
      </div>
      <Button type="submit" size="lg" disabled={!title.trim()}>
        Add
      </Button>
      <p className={styles.quiet}>It is remembered: next time it is in your list.</p>
    </form>
  )
}
