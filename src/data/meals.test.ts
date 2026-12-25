import { describe, expect, it } from 'vitest'
import { planned } from '../state/meals'
import { fitPlan, planForDiet, startingMeals } from './meals'

describe('fitting the meal plan to a goal', () => {
  it.each([1800, 2100, 2400, 2700, 2950, 3300, 3800, 4500])('comes close to %i kcal, with meals people can really make', (kcal) => {
    for (const diet of ['veg', 'egg', 'nonveg'] as const) {
      const plan = fitPlan(planForDiet(startingMeals(), diet), kcal)
      expect(Math.abs(planned(plan).kcal - kcal)).toBeLessThan(110)
      expect(plan.slots.map(({ chosen }) => chosen)).toEqual(planForDiet(startingMeals(), diet).slots.map(({ chosen }) => chosen))
      for (const { options } of plan.slots) for (const { items } of options) expect(items).not.toMatch(/#|undefined|(^|, )(0|½ (helpings|cups))( |$)/)
    }
  })

  it('can be done again and again without drifting', () => {
    const small = fitPlan(startingMeals(), 2300)
    expect(fitPlan(small, 2300)).toEqual(small)
    expect(planned(fitPlan(small, 3200)).kcal).toBeGreaterThan(3090)
  })

  it('names half helpings', () => {
    const texts = fitPlan(startingMeals(), 1700).slots.flatMap(({ options }) => options.map(({ items }) => items)).join(', ')
    expect(texts).toContain('½ cup of dal')
    expect(texts).toMatch(/½ helping of (chicken|egg) curry/)
  })

  it('leaves meals that were changed by hand alone', () => {
    const plan = startingMeals()
    const lunch = plan.slots.find(({ id }) => id === 'lunch')!
    lunch.options[0] = { ...lunch.options[0], kcal: 1000, own: true }
    const own = { id: 'own', title: 'Curd rice', items: '2 cups', diet: 'veg', kcal: 450, protein: 11, cost: 20 } as const
    lunch.options.push(own)
    const fitted = fitPlan(plan, 2400).slots.find(({ id }) => id === 'lunch')!
    expect(fitted.options[0].kcal).toBe(1000)
    expect(fitted.options.at(-1)).toEqual(own)
  })
})
