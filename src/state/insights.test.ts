import { describe, expect, it } from 'vitest'
import { addDays } from '../lib/dates'
import { gainAdvice, reachesTarget, strengthOf, weeklyGymDays } from './insights'
import { weightTrend } from './plan'
import { readData } from './storage'
import type { LoggedExercise, Session } from './types'

// 21 December 2026 is a Monday.
const MONDAY = '2026-12-21'
const noon = (date: string) => new Date(`${date}T12:00:00`).getTime()

/** Weigh-ins every three days for five weeks, changing by `perWeek` kilograms a week. */
const weighIns = (start: number, perWeek: number) => Array.from({ length: 12 }, (_, i) => ({ date: addDays(MONDAY, i * 3 - 33), kg: start + (perWeek * i * 3) / 7 }))

const exercise = (name: string, sets: [weight: number | null, amount: number][], more: Partial<LoggedExercise> = {}): LoggedExercise => ({
  id: name,
  plannedId: null,
  name,
  demo: null,
  group: 'Chest',
  unit: 'reps',
  perSide: false,
  min: 8,
  max: 12,
  rest: 90,
  notes: '',
  dropNotes: '',
  note: '',
  sets: sets.map(([weight, amount]) => ({ kind: 'work', weight, amount, done: true })),
  ...more,
})

const session = (date: string, exercises: LoggedExercise[], kind: Session['kind'] = 'training'): Session => ({
  id: `${date}-${exercises.map(({ name }) => name).join()}`,
  date,
  workoutId: null,
  name: 'Workout',
  kind,
  startedAt: noon(date),
  endedAt: noon(date) + 3_600_000,
  planned: 3,
  exercises,
  note: '',
})

describe('weight advice', () => {
  const advise = (perWeek: number, start = 55) => gainAdvice(weightTrend(weighIns(start, perWeek), 65))

  it('follows the pace of the last weeks', () => {
    expect(advise(0.35).tone).toBe('good')
    expect(advise(0.05).tone).toBe('more')
    expect(advise(-0.3).tone).toBe('more')
    expect(advise(0.9).tone).toBe('less')
    expect(advise(0.35).text).toContain('+0.4 kg a week')
    expect(advise(-0.3).text).toContain('−0.3 kg a week')
  })

  it('waits for enough weigh-ins, and stops at the target', () => {
    expect(gainAdvice(null).tone).toBe('wait')
    expect(gainAdvice(weightTrend([{ date: MONDAY, kg: 55 }], 65)).tone).toBe('wait')
    expect(gainAdvice(weightTrend([{ date: MONDAY, kg: 65.2 }], 65)).title).toBe('You reached your target')
  })

  it('projects the day the target is reached, when that is realistic', () => {
    // 1.65 kg gained by the last weigh-in, so 8.35 kg are left at 0.35 kg a week: about 24 weeks.
    const trend = weightTrend(weighIns(55, 0.35), 65)!
    expect(reachesTarget(trend, MONDAY)).toBe(addDays(MONDAY, Math.ceil((trend.left / 0.35) * 7 - 1e-6)))
    expect(reachesTarget({ latest: 55, left: 10, perWeek: 0.01 }, MONDAY)).toBeNull()
    expect(reachesTarget({ latest: 55, left: 10, perWeek: 0.06 }, MONDAY)).toBeNull()
    expect(reachesTarget({ latest: 66, left: -1, perWeek: 0.3 }, MONDAY)).toBeNull()
  })
})

describe('strength', () => {
  it('follows an exercise through a new name, and compares sets with different reps', () => {
    const [press] = strengthOf([
      session('2026-12-07', [exercise('Chest Press', [[40, 8], [40, 6]], { plannedId: 'a' })]),
      session('2026-12-14', [exercise('Chest Press', [[40, 12]], { plannedId: 'a' })]),
      session('2026-12-21', [exercise('Barbell Bench Press', [[45, 10]], { plannedId: 'a' })]),
    ])
    expect(press).toMatchObject({ name: 'Barbell Bench Press', weighted: true })
    expect(press.points.map(({ value }) => Math.round(value * 10) / 10)).toEqual([50.7, 56, 60])
    expect(press.change).toBeCloseTo(0.184, 2)
  })

  it('counts reps or time where there is no weight, and leaves out recovery days', () => {
    const list = strengthOf([
      session('2026-12-07', [exercise('Plank', [[null, 40]], { unit: 'seconds' })]),
      session('2026-12-12', [exercise('Walking', [[null, 20]], { unit: 'minutes' })], 'recovery'),
      session('2026-12-14', [exercise('Plank', [[null, 60], [null, 50]], { unit: 'seconds' })]),
    ])
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ name: 'Plank', weighted: false, change: 0.5 })
  })

  it('shows one point for a day with two workouts: the better one', () => {
    const [press] = strengthOf([session(MONDAY, [exercise('Press', [[40, 8]])]), session(MONDAY, [exercise('Press', [[45, 8]])])])
    expect(press.points).toHaveLength(1)
    expect(press.points[0].set.weight).toBe(45)
  })
})

describe('weekly attendance', () => {
  it('ends with this week, and counts a day once', () => {
    const data = readData({
      routine: { since: '2026-12-14' },
      training: { history: [session('2026-12-14', [exercise('Press', [[40, 8]])]), session('2026-12-14', [exercise('Row', [[40, 8]])]), session('2026-12-22', [exercise('Row', [[40, 8]])])] },
      days: { '2026-12-16': { gym: true } },
    })
    const weeks = weeklyGymDays(data, '2026-12-25', 4)
    expect(weeks.map(({ monday, days, planned }) => [monday, days, planned])).toEqual([
      ['2026-11-30', 0, 0],
      ['2026-12-07', 0, 0],
      ['2026-12-14', 2, 5],
      ['2026-12-21', 1, 5],
    ])
  })
})
