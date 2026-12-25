import { dailyGoal } from '../state/goals'
import { useApp } from '../state/hooks'
import { planned } from '../state/meals'
import { useToday } from './useToday'

/** Calories and protein to aim for: worked out from the profile (`own`), or else what the meal plan adds up to. */
export function useGoal(): { kcal: number; protein: number; own: boolean } {
  const today = useToday()
  const settings = useApp((data) => data.settings)
  const kg = useApp((data) => data.body.at(-1)?.kg)
  const meals = useApp((data) => data.meals)
  const goal = dailyGoal(settings, kg, today)
  return goal ? { kcal: goal.kcal, protein: goal.protein, own: true } : { ...planned(meals), own: false }
}
