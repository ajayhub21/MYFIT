import type { Diet, MealOption, MealPlan, MealSlot } from '../state/types'

/**
 * A simple weight-gain day built from food that is cheap and easy to find in Chennai.
 *
 * Calories and protein are those of the food table for a usual home-cooked amount (a test compares
 * them), and costs are rough shop prices from December 2026. Every meal can be edited in the app.
 */
export const planFoods = {
  banana: ['1 banana', '# bananas', 107, 0.8, 7],
  dates: ['1 date', '# dates', 23, 0.2, 3],
  peanuts: ['1 handful of peanuts (30 g)', '# handfuls of peanuts', 176, 7.3, 6],
  peanutButter: ['1 tbsp peanut butter', '# tbsp peanut butter', 96, 3.6, 7],
  milk: ['1 glass of toned milk (250 ml)', '# glasses of toned milk', 150, 8, 11],
  curd: ['1 cup of curd', '# cups of curd', 92, 5.3, 10],
  egg: ['1 egg', '# eggs', 72, 6.2, 8],
  idli: ['1 idli', '# idlis', 54, 1.6, 4],
  dosa: ['1 dosa', '# dosas', 179, 4.4, 8],
  pongal: ['1 bowl of ven pongal', '# bowls of ven pongal', 315, 8, 15],
  sambar: ['1 cup of sambar', '# cups of sambar', 124, 5.2, 12],
  chutney: ['1 spoon of coconut chutney', '# spoons of coconut chutney', 36, 0.6, 3],
  oats: ['1 bowl of oats (50 g dry)', '# bowls of oats', 190, 6.6, 10],
  bread: ['1 slice of bread', '# slices of bread', 74, 2.5, 3],
  chapati: ['1 chapati', '# chapatis', 123, 3.4, 4],
  rice: ['1 cup of cooked rice', '# cups of cooked rice', 208, 4.3, 6],
  dal: ['1 cup of dal', '# cups of dal', 198, 9.4, 12],
  poriyal: ['1 cup of vegetable poriyal', '# cups of vegetable poriyal', 110, 2.4, 10],
  chicken: ['1 cup of chicken curry', '# cups of chicken curry', 274, 22.4, 38],
  fish: ['1 cup of fish curry', '# cups of fish curry', 222, 17.4, 40],
  eggCurry: ['egg curry (2 eggs)', '# helpings of egg curry', 254, 13.5, 24],
  soya: ['soya chunks curry (30 g dry)', '# helpings of soya chunks curry', 165, 16.2, 8],
  paneer: ['1 cup of paneer curry', '# cups of paneer curry', 353, 15.7, 38],
  chana: ['1 cup of chana sundal', '# cups of chana sundal', 279, 11.6, 12],
  greenGram: ['1 cup of green gram sundal', '# cups of green gram sundal', 203, 9.2, 10],
  sweetPotato: ['1 boiled sweet potato (150 g)', '# boiled sweet potatoes', 114, 2.1, 10],
  roastedGram: ['1 handful of roasted gram (40 g)', '# handfuls of roasted gram', 148, 9, 6],
} as const satisfies Record<string, readonly [one: string, many: string, kcal: number, protein: number, cost: number]>

type FoodId = keyof typeof planFoods
type Portion = [food: FoodId, amount: number]

/** What is counted in whole pieces. Everything else can be halved. */
const whole: ReadonlySet<FoodId> = new Set(['banana', 'dates', 'egg', 'idli', 'dosa', 'chutney', 'bread', 'chapati', 'peanutButter', 'sweetPotato'])

/** A bigger or smaller helping, in amounts people really eat: 4 idlis become 3, not 3.2. */
function helping([food, amount]: Portion, size: number): Portion {
  const step = whole.has(food) ? 1 : 0.5
  return [food, Math.max(step, Math.round((amount * size) / step) * step)]
}

const amountText = (amount: number) => `${Math.floor(amount) || ''}${amount % 1 ? '½' : ''}`
function portionText([food, amount]: Portion): string {
  const [one, many] = planFoods[food]
  if (amount > 1) return many.replace('#', amountText(amount))
  if (amount === 1) return one
  return one.startsWith('1 ') ? one.replace('1', '½') : many.replace('# helpings', '½ helping')
}

function meal(id: string, title: string, diet: Diet, portions: Portion[]): MealOption {
  const total = (column: 2 | 3 | 4) => Math.round(portions.reduce((sum, [food, amount]) => sum + planFoods[food][column] * amount, 0))
  return { id, title, diet, items: portions.map(portionText).join(', '), kcal: total(2), protein: total(3), cost: total(4) }
}

type Meal = [id: string, title: string, diet: Diet, portions: Portion[]]
const slot = (id: string, name: string, time: string, meals: Meal[], optional = false) => ({ id, name, time, optional, meals })

export const dietNames: Record<Diet, string> = { veg: 'Vegetarian', egg: 'With eggs', nonveg: 'Non-veg' }
const allowed: Record<Diet, readonly Diet[]> = { veg: ['veg'], egg: ['veg', 'egg'], nonveg: ['veg', 'egg', 'nonveg'] }
export const suits = (option: Pick<MealOption, 'diet'>, diet: Diet): boolean => allowed[diet].includes(option.diet)

const slots = [
  slot('pre', 'Morning / pre-workout', '05:45', [
    ['pre-dates', 'Banana & dates', 'veg', [['banana', 1], ['dates', 3]]],
    ['pre-oats', 'Small oats with milk', 'veg', [['oats', 0.5], ['milk', 0.5]]],
    ['pre-toast', 'Peanut butter toast', 'veg', [['bread', 2], ['peanutButter', 1]]],
  ]),
  slot('breakfast', 'Breakfast', '08:00', [
    ['breakfast-idli-egg', 'Idli, sambar & boiled eggs', 'egg', [['idli', 4], ['sambar', 1], ['chutney', 2], ['egg', 2]]],
    ['breakfast-idli', 'Idli, sambar & milk', 'veg', [['idli', 4], ['sambar', 1], ['chutney', 2], ['milk', 1]]],
    ['breakfast-dosa', 'Dosa & egg omelette', 'egg', [['dosa', 2], ['chutney', 2], ['egg', 2]]],
    ['breakfast-pongal', 'Ven pongal, sambar & milk', 'veg', [['pongal', 1], ['sambar', 1], ['milk', 1]]],
    ['breakfast-oats', 'Oats, banana & peanut butter', 'veg', [['oats', 1], ['milk', 1], ['banana', 1], ['peanutButter', 1]]],
  ]),
  slot('snack', 'Mid-morning snack', '11:00', [
    ['snack-shake', 'Banana peanut milkshake', 'veg', [['milk', 1], ['banana', 1], ['peanutButter', 1]]],
    ['snack-peanuts', 'Peanuts & banana', 'veg', [['peanuts', 1], ['banana', 1]]],
    ['snack-gram', 'Roasted gram & milk', 'veg', [['roastedGram', 1], ['milk', 1]]],
  ]),
  slot('lunch', 'Lunch', '13:00', [
    ['lunch-chicken', 'Rice, dal, poriyal & chicken', 'nonveg', [['rice', 1.5], ['dal', 0.5], ['poriyal', 1], ['curd', 1], ['chicken', 1]]],
    ['lunch-egg', 'Rice, dal, poriyal & egg curry', 'egg', [['rice', 1.5], ['dal', 0.5], ['poriyal', 1], ['curd', 1], ['eggCurry', 1]]],
    ['lunch-soya', 'Rice, dal, poriyal & soya', 'veg', [['rice', 1.5], ['dal', 1], ['poriyal', 1], ['curd', 1], ['soya', 1]]],
    ['lunch-fish', 'Rice, sambar, poriyal & fish', 'nonveg', [['rice', 1.5], ['sambar', 1], ['poriyal', 1], ['curd', 1], ['fish', 1]]],
  ]),
  slot('evening', 'Evening snack', '16:30', [
    ['evening-chana', 'Chana sundal', 'veg', [['chana', 1]]],
    ['evening-gram', 'Green gram sundal & peanuts', 'veg', [['greenGram', 1], ['peanuts', 0.5]]],
    ['evening-egg', 'Boiled eggs & sweet potato', 'egg', [['egg', 2], ['sweetPotato', 1]]],
  ]),
  slot('dinner', 'Dinner', '20:00', [
    ['dinner-egg', 'Chapati & egg curry', 'egg', [['chapati', 3], ['eggCurry', 1]]],
    ['dinner-dal', 'Chapati, dal & curd', 'veg', [['chapati', 3], ['dal', 1], ['curd', 1]]],
    ['dinner-paneer', 'Chapati & paneer curry', 'veg', [['chapati', 3], ['paneer', 1]]],
    ['dinner-chicken', 'Chapati & chicken curry', 'nonveg', [['chapati', 3], ['chicken', 1]]],
    ['dinner-dosa', 'Dosa, sambar & curd', 'veg', [['dosa', 3], ['sambar', 1], ['curd', 1]]],
  ]),
  slot('milk', 'Bedtime milk', '22:00', [
    ['milk-plain', 'Warm milk', 'veg', [['milk', 1]]],
    ['milk-dates', 'Warm milk & dates', 'veg', [['milk', 1], ['dates', 3]]],
  ], true),
]

const build = (size: number): MealSlot[] =>
  slots.map(({ meals, ...entry }) => {
    const options = meals.map(([id, title, diet, portions]) => meal(id, title, diet, portions.map((portion) => helping(portion, size))))
    return { ...entry, options, chosen: options[0].id }
  })

const byId = (size: number) => new Map(build(size).flatMap(({ options }) => options.map((option) => [option.id, option])))
/** From two thirds of a normal helping to nearly double. */
const sizes = Array.from({ length: 13 }, (_, i) => 0.6 + i * 0.1).map((size) => ({ size, meals: byId(size) }))
const usual = byId(1)

/**
 * Changes the helpings of the ready-made meals until a normal day comes closest to the goal, with
 * all meals of the day about equally big. Meals written or changed by hand stay as they are.
 */
export function fitPlan(plan: MealPlan, kcal: number): MealPlan {
  const chosenOf = ({ options, chosen }: MealSlot) => options.find(({ id }) => id === chosen) ?? options[0]
  const isReadyMade = (option: MealOption) => !option.own && usual.has(option.id)
  const normalDay = plan.slots.reduce((sum, entry) => sum + (isReadyMade(chosenOf(entry)) ? usual.get(chosenOf(entry).id)! : chosenOf(entry)).kcal, 0)
  const wanted = Math.min(Math.max(kcal / normalDay, sizes[0].size), sizes.at(-1)!.size)

  // Slot by slot, keeps the most even way to reach every total, to the nearest 10 kcal.
  let ways = new Map<number, { total: number; uneven: number; slots: MealSlot[] }>([[0, { total: 0, uneven: 0, slots: [] }]])
  for (const entry of plan.slots) {
    const readyMade = new Set(entry.options.filter(isReadyMade))
    const next: typeof ways = new Map()
    for (const { size, meals } of sizes) {
      const resized = { ...entry, options: entry.options.map((option) => (readyMade.has(option) ? meals.get(option.id)! : option)) }
      for (const way of ways.values()) {
        const [total, uneven] = [way.total + chosenOf(resized).kcal, way.uneven + (size - wanted) ** 2]
        const known = next.get(Math.round(total / 10))
        if (!known || uneven < known.uneven) next.set(Math.round(total / 10), { total, uneven, slots: [...way.slots, resized] })
      }
    }
    ways = next
  }
  // 100 kcal off the goal is as bad as every meal being a quarter bigger or smaller than the rest.
  const cost = ({ total, uneven }: { total: number; uneven: number }) => ((total - kcal) / 100) ** 2 + uneven / (plan.slots.length * 0.25 ** 2)
  return { ...plan, slots: [...ways.values()].reduce((best, way) => (cost(way) < cost(best) ? way : best)).slots }
}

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

export const startingMeals = (): MealPlan => ({ diet: 'nonveg', slots: build(1) })
