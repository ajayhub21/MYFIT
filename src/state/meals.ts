import { type DateKey, daysBetween } from '../lib/dates'
import type { DayLog, EatenMeal, ExtraMeal, MealOption, MealPlan, MealSlot } from './types'

export interface Nutrition {
  kcal: number
  protein: number
  cost: number
}

const sum = (meals: readonly Nutrition[]): Nutrition =>
  meals.reduce<Nutrition>((total, meal) => ({ kcal: total.kcal + meal.kcal, protein: total.protein + meal.protein, cost: total.cost + meal.cost }), { kcal: 0, protein: 0, cost: 0 })

export const chosenMeal = (slot: MealSlot): MealOption => slot.options.find(({ id }) => id === slot.chosen) ?? slot.options[0]
export const asEaten = ({ title, kcal, protein, cost }: MealOption): EatenMeal => ({ title, kcal, protein, cost })
export const planned = (plan: MealPlan): Nutrition => sum(plan.slots.map(chosenMeal))
export const eaten = (day: DayLog | undefined): Nutrition => sum(day ? [...Object.values(day.eaten), ...day.extras] : [])

export interface Habit {
  /** As it was eaten the last time. */
  meal: ExtraMeal
  /** Counts how often it was eaten, recent days more than long ago. */
  score: number
}

/** Foods added by hand or from the food list in the last months, the usual ones first. */
export function habits(days: Record<DateKey, DayLog>, today: DateKey): Habit[] {
  const found = new Map<string, Habit>()
  for (const [date, day] of Object.entries(days).sort(([a], [b]) => a.localeCompare(b))) {
    const ago = daysBetween(date, today)
    if (ago < 0 || ago > 120) continue
    for (const meal of day.extras) {
      const key = meal.portion?.food ?? meal.title.trim().toLowerCase()
      found.set(key, { meal, score: (found.get(key)?.score ?? 0) + 0.96 ** ago })
    }
  }
  return [...found.values()].sort((a, b) => b.score - a.score)
}
