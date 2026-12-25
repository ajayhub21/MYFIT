import type { Diet, EatenMeal, Portion } from '../state/types'

export interface Food {
  id: string
  name: string
  /** What else people call it, for the search. */
  also: string
  diet: Diet
  /** Per 100 g, or per 100 ml of a drink. */
  kcal: number
  protein: number
  /** Usual amounts, such as one piece or one cup, in grams or millilitres. The first is suggested. */
  units: readonly (readonly [name: string, grams: number])[]
  liquid?: boolean
}

/** Every food can also be weighed. */
export const unitsOf = (food: Food): Food['units'] => [...food.units, [food.liquid ? 'ml' : 'g', 1]]
export const gramsOf = (food: Food, { unit, amount }: Omit<Portion, 'food'>): number => amount * (unitsOf(food).find(([name]) => name === unit) ?? food.units[0])[1]

/** What goes into the day's log for this much of a food. */
export function asMeal(food: Food, { unit, amount }: Omit<Portion, 'food'>): EatenMeal & { portion: Portion } {
  const grams = gramsOf(food, { unit, amount })
  return {
    title: food.name,
    kcal: Math.round((food.kcal * grams) / 100),
    protein: Math.round((food.protein * grams) / 10) / 10,
    cost: 0,
    portion: { food: food.id, unit, amount },
  }
}
