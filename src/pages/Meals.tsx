import { useState } from 'react'
import { Card, Page } from '../components/layout/Page'
import { MealSheet } from '../components/log/MealSheet'
import { NoteSheet } from '../components/log/NoteSheet'
import styles from '../components/meals/Meals.module.css'
import { SwapSheet } from '../components/meals/SwapSheet'
import { WaterCard } from '../components/meals/WaterCard'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Meter } from '../components/ui/Meter'
import { Segmented } from '../components/ui/Segmented'
import { ProfileSheet } from '../components/settings/SettingsSheets'
import { dietNames, fitPlan } from '../data/meals'
import { useGoal } from '../hooks/useGoal'
import { useToday } from '../hooks/useToday'
import { cx } from '../lib/cx'
import { relativeDay } from '../lib/dates'
import { formatKg, formatNumber, formatPortion, formatRupees } from '../lib/format'
import { toast } from '../lib/toast'
import { useActions } from '../state/actions'
import { useApp, useAppDispatch } from '../state/hooks'
import { gainAdvice } from '../state/insights'
import { chosenMeal, eaten, planned } from '../state/meals'
import { weightTrend } from '../state/plan'
import { daysSlice, mealsSlice } from '../state/slices'
import type { Diet, MealSlot, Note } from '../state/types'

const diets = (Object.keys(dietNames) as Diet[]).map((value) => ({ value, label: dietNames[value] }))

/** 13:00 → 1:00 pm */
const clock = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')}\u00a0${hours < 12 ? 'am' : 'pm'}`
}

export default function Meals() {
  const today = useToday()
  const dispatch = useAppDispatch()
  const meals = useApp((data) => data.meals)
  const day = useApp((data) => data.days[today])
  const body = useApp((data) => data.body)
  const target = useApp((data) => data.settings.target)
  const notes = useApp((data) => data.notes)
  const { tickMeal } = useActions()
  const [swapping, setSwapping] = useState<MealSlot | null>(null)
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState<Note | 'new' | null>(null)
  const [profile, setProfile] = useState(false)
  const goal = useGoal()

  const [plan, had] = [planned(meals), eaten(day)]
  const advice = gainAdvice(weightTrend(body, target))
  const foodNotes = notes.filter(({ topic }) => topic === 'food').slice(-3).reverse()
  const slots = [...meals.slots].sort((a, b) => a.time.localeCompare(b.time))

  const fittedPlan = fitPlan(meals, goal.kcal)
  const fitted = planned(fittedPlan)
  const fit = () => {
    dispatch(mealsSlice.actions.restoreMeals(fittedPlan))
    toast(`Meals changed to ${formatNumber(fitted.kcal)} kcal a day`, { label: 'Undo', run: () => dispatch(mealsSlice.actions.restoreMeals(meals)) })
  }

  const chooseDiet = (diet: Diet) => {
    dispatch(mealsSlice.actions.chooseDiet(diet))
    toast(`Meal plan: ${dietNames[diet].toLowerCase()}`, { label: 'Undo', run: () => dispatch(mealsSlice.actions.restoreMeals(meals)) })
  }

  return (
    <Page
      title="Meal Plan"
      heading={
        <>
          Meal Plan <span className="muted">to reach {formatKg(target)}</span>
        </>
      }
      className={styles.layout}
    >
      <div className={styles.main}>
        <Card title="Today">
          <div className={styles.totals}>
            <div>
              <p className={styles.big}>
                {formatNumber(had.kcal)} <span className="muted">of {formatNumber(goal.kcal)} kcal</span>
              </p>
              <Meter label="Calories today" value={had.kcal} max={goal.kcal} valueText={`${formatNumber(had.kcal)} of ${formatNumber(goal.kcal)} kilocalories`} />
            </div>
            <div>
              <p className={styles.big}>
                {formatNumber(had.protein)} <span className="muted">of {formatNumber(goal.protein)} g protein</span>
              </p>
              <Meter label="Protein today" value={had.protein} max={goal.protein} valueText={`${formatNumber(had.protein)} of ${formatNumber(goal.protein)} grams`} />
            </div>
          </div>
          <p className={styles.cost}>
            The meals below add up to {formatNumber(plan.kcal)} kcal and {formatNumber(plan.protein)} g protein, for about {formatRupees(plan.cost)} a day or {formatRupees(Math.round((plan.cost * 30) / 100) * 100)} a month.
          </p>
          {goal.own && Math.abs(plan.kcal - goal.kcal) > 120 && fitted.kcal !== plan.kcal && (
            <Button size="sm" variant="secondary" className={styles.fit} onClick={fit}>
              Fit the meals to my goal
            </Button>
          )}
          {!goal.own && (
            <Button size="sm" variant="secondary" className={styles.fit} onClick={() => setProfile(true)}>
              Work out my own goal
            </Button>
          )}
        </Card>

        <Card title="Meals">
          <Segmented label="Food you eat" hideLabel options={diets} value={meals.diet} onChange={chooseDiet} className={styles.diet} />
          <ul className={styles.slots}>
            {slots.map((slot) => {
              const done = day?.eaten[slot.id]
              const option = chosenMeal(slot)
              return (
                <li key={slot.id} className={cx(styles.slot, done && styles.done)}>
                  <label>
                    <input type="checkbox" checked={Boolean(done)} onChange={(event) => tickMeal(today, slot, event.target.checked)} />
                    <span className={styles.box} aria-hidden="true">
                      <Icon name="check" size={16} strokeWidth={2.6} />
                    </span>
                    <span className={styles.what}>
                      <span className={styles.when}>
                        {slot.name}, {clock(slot.time)}
                        {slot.optional && ' (optional)'}
                      </span>
                      <strong>{done?.title ?? option.title}</strong>
                      {option.items && (!done || done.title === option.title) && <span>{option.items}</span>}
                      <span className={styles.facts}>
                        {formatNumber((done ?? option).kcal)} kcal, {formatNumber((done ?? option).protein)} g protein, {formatRupees((done ?? option).cost)}
                      </span>
                    </span>
                  </label>
                  <button type="button" className={styles.swap} onClick={() => setSwapping(slot)} aria-label={`Change ${slot.name}`}>
                    <Icon name="swap" size={18} /> Swap
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <div className={styles.side}>
        <Card title={advice.title} className={styles.advice}>
          <p>{advice.text}</p>
          <p className={styles.small}>General guidance, not medical advice.</p>
        </Card>
        <WaterCard today={today} />
        <Card title="Also eaten today">
          {day?.extras.length ? (
            <ul className={styles.extras}>
              {day.extras.map((extra) => (
                <li key={extra.id}>
                  <span>
                    <strong>{extra.title}</strong>
                    {extra.portion && `${formatPortion(extra.portion.amount, extra.portion.unit)}: `}
                    {formatNumber(extra.kcal)} kcal, {formatNumber(extra.protein)} g protein
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${extra.title}`}
                    onClick={() => {
                      dispatch(daysSlice.actions.removeExtra({ date: today, id: extra.id }))
                      toast(`${extra.title} removed`, { label: 'Undo', run: () => dispatch(daysSlice.actions.addExtra({ date: today, meal: extra })) })
                    }}
                  >
                    <Icon name="close" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.quiet}>Snacks and meals that are not on the plan count towards your day too.</p>
          )}
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Icon name="plus" /> Add food
          </Button>
        </Card>
        <Card title="Food notes">
          {foodNotes.length ? (
            <ul className={styles.notes}>
              {foodNotes.map((entry) => (
                <li key={entry.id}>
                  <button type="button" onClick={() => setNote(entry)}>
                    <span>{relativeDay(entry.date, today)}</span>
                    {entry.text}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.quiet}>What gave you energy, what upset your stomach, what was cheap this week.</p>
          )}
          <Button variant="secondary" onClick={() => setNote('new')}>
            <Icon name="plus" /> Add a note
          </Button>
        </Card>
        <p className={styles.small}>Calories, protein and prices are estimates for home-cooked portions and Chennai shop prices in December 2026. Tap Swap and then the pencil to make any meal match yours.</p>
      </div>

      {swapping && <SwapSheet slot={swapping} date={today} onClose={() => setSwapping(null)} />}
      {adding && <MealSheet extraOnly onClose={() => setAdding(false)} />}
      {profile && <ProfileSheet onClose={() => setProfile(false)} />}
      {note === 'new' && <NoteSheet topic="food" onClose={() => setNote(null)} />}
      {note && note !== 'new' && <NoteSheet note={note} onClose={() => setNote(null)} />}
    </Page>
  )
}
