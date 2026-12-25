import type { Diet, MealOption, MealPlan, MealSlot } from '../state/types'

/**
 * A simple weight-gain day built from food that is cheap and easy to find in Chennai.
 *
 * Calories and protein are typical values for a home-cooked portion, and costs are rough shop prices
 * from December 2026. They are estimates, and every meal can be edited in the app.
 */
const foods = {
  banana: ['1 banana', '# bananas', 105, 1.3, 7],
  dates: ['1 date', '# dates', 23, 0.2, 3],
  peanuts: ['1 handful of peanuts (30 g)', '# handfuls of peanuts', 175, 7, 6],
  peanutButter: ['1 tbsp peanut butter', '# tbsp peanut butter', 95, 4, 7],
  milk: ['1 glass of toned milk (250 ml)', '# glasses of toned milk', 148, 8, 11],
  curd: ['1 cup of curd', '# cups of curd', 90, 5, 10],
  egg: ['1 egg', '# eggs', 78, 6.3, 8],
  idli: ['1 idli', '# idlis', 55, 1.8, 4],
  dosa: ['1 dosa', '# dosas', 165, 4, 8],
  pongal: ['1 bowl of ven pongal', '# bowls of ven pongal', 320, 9, 15],
  sambar: ['1 cup of sambar', '# cups of sambar', 130, 5, 12],
  chutney: ['1 spoon of coconut chutney', '# spoons of coconut chutney', 30, 0.5, 3],
  oats: ['1 bowl of oats (50 g dry)', '# bowls of oats', 190, 6.5, 10],
  bread: ['1 slice of bread', '# slices of bread', 75, 2.5, 3],
  chapati: ['1 chapati', '# chapatis', 120, 3.5, 4],
  rice: ['1 cup of cooked rice', '# cups of cooked rice', 205, 4.3, 6],
  dal: ['1 cup of dal', '# cups of dal', 180, 10, 12],
  poriyal: ['1 cup of vegetable poriyal', '# cups of vegetable poriyal', 90, 2.5, 10],
  chicken: ['chicken curry (100 g cooked)', '# helpings of chicken curry', 200, 27, 38],
  fish: ['fish curry (100 g)', '# helpings of fish curry', 180, 20, 40],
  eggCurry: ['egg curry (2 eggs)', '# helpings of egg curry', 230, 13, 24],
  soya: ['soya chunks curry (30 g dry)', '# helpings of soya chunks curry', 150, 15.6, 8],
  paneer: ['paneer curry (80 g)', '# helpings of paneer curry', 280, 14.5, 38],
  chana: ['1 cup of chana sundal', '# cups of chana sundal', 245, 13, 12],
  greenGram: ['1 cup of green gram sundal', '# cups of green gram sundal', 160, 10.5, 10],
  sweetPotato: ['1 boiled sweet potato (150 g)', '# boiled sweet potatoes', 130, 2.4, 10],
  roastedGram: ['1 handful of roasted gram (40 g)', '# handfuls of roasted gram', 150, 9, 6],
} as const satisfies Record<string, readonly [one: string, many: string, kcal: number, protein: number, cost: number]>

type Portion = [food: keyof typeof foods, amount: number]

const amountText = (amount: number) => `${Math.floor(amount) || ''}${amount % 1 ? '½' : ''}`
const portionText = ([food, amount]: Portion) =>
  amount > 1 ? foods[food][1].replace('#', amountText(amount)) : foods[food][0].replace(/^1 /, `${amountText(amount)} `)

function meal(id: string, title: string, diet: Diet, portions: Portion[]): MealOption {
  const total = (column: 2 | 3 | 4) => Math.round(portions.reduce((sum, [food, amount]) => sum + foods[food][column] * amount, 0))
  return { id, title, diet, items: portions.map(portionText).join(', '), kcal: total(2), protein: total(3), cost: total(4) }
}

const slot = (id: string, name: string, time: string, options: MealOption[], optional = false): MealSlot => ({ id, name, time, optional, options, chosen: options[0].id })

export const dietNames: Record<Diet, string> = { veg: 'Vegetarian', egg: 'With eggs', nonveg: 'Non-veg' }
const allowed: Record<Diet, readonly Diet[]> = { veg: ['veg'], egg: ['veg', 'egg'], nonveg: ['veg', 'egg', 'nonveg'] }
export const suits = (option: MealOption, diet: Diet): boolean => allowed[diet].includes(option.diet)

const slots: MealSlot[] = [
  slot('pre', 'Morning / pre-workout', '05:45', [
    meal('pre-dates', 'Banana & dates', 'veg', [['banana', 1], ['dates', 3]]),
    meal('pre-oats', 'Small oats with milk', 'veg', [['oats', 0.5], ['milk', 0.5]]),
    meal('pre-toast', 'Peanut butter toast', 'veg', [['bread', 2], ['peanutButter', 1]]),
  ]),
  slot('breakfast', 'Breakfast', '08:00', [
    meal('breakfast-idli-egg', 'Idli, sambar & boiled eggs', 'egg', [['idli', 4], ['sambar', 1], ['chutney', 2], ['egg', 2]]),
    meal('breakfast-idli', 'Idli, sambar & milk', 'veg', [['idli', 4], ['sambar', 1], ['chutney', 2], ['milk', 1]]),
    meal('breakfast-dosa', 'Dosa & egg omelette', 'egg', [['dosa', 2], ['chutney', 2], ['egg', 2]]),
    meal('breakfast-pongal', 'Ven pongal, sambar & milk', 'veg', [['pongal', 1], ['sambar', 1], ['milk', 1]]),
    meal('breakfast-oats', 'Oats, banana & peanut butter', 'veg', [['oats', 1], ['milk', 1], ['banana', 1], ['peanutButter', 1]]),
  ]),
  slot('snack', 'Mid-morning snack', '11:00', [
    meal('snack-shake', 'Banana peanut milkshake', 'veg', [['milk', 1], ['banana', 1], ['peanutButter', 1]]),
    meal('snack-peanuts', 'Peanuts & banana', 'veg', [['peanuts', 1], ['banana', 1]]),
    meal('snack-gram', 'Roasted gram & milk', 'veg', [['roastedGram', 1], ['milk', 1]]),
  ]),
  slot('lunch', 'Lunch', '13:00', [
    meal('lunch-chicken', 'Rice, dal, poriyal & chicken', 'nonveg', [['rice', 1.5], ['dal', 1], ['poriyal', 1], ['curd', 1], ['chicken', 1]]),
    meal('lunch-egg', 'Rice, dal, poriyal & egg curry', 'egg', [['rice', 1.5], ['dal', 1], ['poriyal', 1], ['curd', 1], ['eggCurry', 1]]),
    meal('lunch-soya', 'Rice, dal, poriyal & soya', 'veg', [['rice', 1.5], ['dal', 1], ['poriyal', 1], ['curd', 1], ['soya', 1]]),
    meal('lunch-fish', 'Rice, sambar, poriyal & fish', 'nonveg', [['rice', 1.5], ['sambar', 1], ['poriyal', 1], ['curd', 1], ['fish', 1]]),
  ]),
  slot('evening', 'Evening snack', '16:30', [
    meal('evening-chana', 'Chana sundal', 'veg', [['chana', 1]]),
    meal('evening-gram', 'Green gram sundal & peanuts', 'veg', [['greenGram', 1], ['peanuts', 0.5]]),
    meal('evening-egg', 'Boiled eggs & sweet potato', 'egg', [['egg', 2], ['sweetPotato', 1]]),
  ]),
  slot('dinner', 'Dinner', '20:00', [
    meal('dinner-egg', 'Chapati & egg curry', 'egg', [['chapati', 3], ['eggCurry', 1]]),
    meal('dinner-dal', 'Chapati, dal & curd', 'veg', [['chapati', 3], ['dal', 1], ['curd', 1]]),
    meal('dinner-paneer', 'Chapati & paneer curry', 'veg', [['chapati', 3], ['paneer', 1]]),
    meal('dinner-chicken', 'Chapati & chicken curry', 'nonveg', [['chapati', 3], ['chicken', 1]]),
    meal('dinner-dosa', 'Dosa, sambar & curd', 'veg', [['dosa', 3], ['sambar', 1], ['curd', 1]]),
  ]),
  slot('milk', 'Bedtime milk', '22:00', [
    meal('milk-plain', 'Warm milk', 'veg', [['milk', 1]]),
    meal('milk-dates', 'Warm milk & dates', 'veg', [['milk', 1], ['dates', 3]]),
  ], true),
]

/** Moves every slot to its first meal that fits the diet. */
export function planForDiet(plan: MealPlan, diet: Diet): MealPlan {
  return {
    diet,
    slots: plan.slots.map((entry) => {
      const current = entry.options.find((option) => option.id === entry.chosen)
      if (diet !== 'nonveg' && current && suits(current, diet)) return entry
      const best = entry.options.find((option) => suits(option, diet))
      return best ? { ...entry, chosen: best.id } : entry
    }),
  }
}

export const startingMeals = (): MealPlan => ({ diet: 'nonveg', slots: slots.map((entry) => ({ ...entry, options: [...entry.options] })) })
