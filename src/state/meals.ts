import type { DayLog, EatenMeal, MealOption, MealPlan, MealSlot } from './types'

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
