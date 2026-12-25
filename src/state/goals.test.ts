import { describe, expect, it } from 'vitest'
import { dailyGoal, energyUse, expectedDay, healthyWeights } from './goals'

const today = '2026-12-25'
const person = { sex: 'male', born: 2001, activity: 'sitting', target: 65 } as const

describe('daily goal', () => {
  it.each([
    // Table 1a of the ICMR-NIN 2020 brief note: reference adults of 65 and 55 kg.
    ['male', 65, 1.4, 2110],
    ['male', 65, 1.8, 2710],
    ['female', 55, 1.4, 1660],
    ['female', 55, 1.8, 2130],
  ] as const)('matches the published energy needs: %s, %i kg, activity %d', (sex, kg, level, kcal) => {
    expect(Math.abs(energyUse(sex, 25, kg, level) / kcal - 1)).toBeLessThan(0.015)
  })

  it('adds food to gain weight and takes some away to lose it', () => {
    const gain = dailyGoal(person, 55, today)!
    expect(gain).toMatchObject({ kcal: 2400, protein: 100, extra: 350 })
    expect(gain.perWeek).toBeCloseTo(0.32, 2)
    expect(dailyGoal(person, 65, today)!.extra).toBe(0)
    expect(dailyGoal(person, 80, today)!.extra).toBeLessThan(0)
  })

  it('needs more for physical work', () => {
    expect(dailyGoal({ ...person, activity: 'heavy' }, 55, today)!.kcal).toBeGreaterThan(dailyGoal(person, 55, today)!.kcal + 400)
  })

  it('waits until everything it needs is known', () => {
    expect(dailyGoal({ ...person, sex: null }, 55, today)).toBeNull()
    expect(dailyGoal({ ...person, born: null }, 55, today)).toBeNull()
    expect(dailyGoal(person, null, today)).toBeNull()
  })

  it('says when the target would be reached', () => {
    const goal = dailyGoal(person, 55, today)!
    // 10 kg at 0.32 kg a week is a little over 31 weeks.
    expect(expectedDay(55, 65, goal, today)).toBe('2027-08-02')
    expect(expectedDay(66, 65, goal, today)).toBeNull()
  })

  it('knows the healthy range for a height', () => {
    expect(healthyWeights(170)).toEqual([54, 66])
  })
})
