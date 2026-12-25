// @vitest-environment node
import { existsSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { demos } from '../scene/exercises'
import { exerciseList, exercises } from './exercises'
import { startingMeals, suits } from './meals'
import { startingRoutine } from './routine'

describe('exercise library', () => {
  it('has a 3D demonstration for every exercise, and the other way round', () => {
    expect([...demos.keys()].sort()).toEqual([...exercises.keys()].sort())
    expect(exerciseList).toHaveLength(38)
  })

  it.each(exerciseList.map(({ id }) => id))('%s has its animation files', (id) => {
    for (const end of ['day.webp', 'night.webp', 'gif', 'day.still.webp', 'night.still.webp']) {
      const file = `public/demos/${id}.${end}`
      expect(existsSync(file), file).toBe(true)
      expect(statSync(file).size).toBeGreaterThan(1000)
    }
  })

  it('explains every exercise and says where the technique comes from', () => {
    for (const entry of exerciseList) {
      expect(entry.steps.length).toBeGreaterThanOrEqual(3)
      expect(entry.avoid.length).toBeGreaterThanOrEqual(2)
      expect(entry.primary.length).toBeGreaterThan(0)
      if (entry.id !== 'walking') expect(entry.source?.url).toMatch(/^https:\/\/(exrx\.net|www\.acefitness\.org)\//)
    }
  })
})

describe('starting routine', () => {
  const routine = startingRoutine('2026-12-25')
  const day = (weekday: number) => routine.workouts.find(({ id }) => id === routine.week[weekday])
  const written = (weekday: number) => day(weekday)?.exercises.map(({ name, sets, min, max, perSide }) => `${name} ${sets}×${min === max ? min : `${min}–${max}`}${perSide ? ' each side' : ''}`)

  it('matches the plan its owner wrote down', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((weekday) => day(weekday)?.name ?? 'Rest')).toEqual([
      'Chest & Triceps',
      'Back & Biceps',
      'Legs',
      'Shoulders, Traps & Forearms',
      'Upper Body Combination',
      'Recovery',
      'Rest',
    ])
    expect(written(0)).toEqual([
      'Flat Barbell Bench Press 3×8–10',
      '45-Degree Incline Dumbbell Press 3×8–12',
      'Incline Dumbbell Fly 2×10–15',
      'Lying Dumbbell Pullover 2×10–12',
      'Rope Overhead Triceps Extension 3×10–12',
      'Dumbbell Triceps Kickback 2×12–15 each side',
      'Rope Triceps Pushdown 2×10–15',
    ])
    expect(written(1)).toEqual([
      'Front Lat Pulldown 3×8–12',
      'Seated Cable Row 3×8–12',
      'Close-Grip Lat Pulldown 2×10–12',
      'Straight-Arm Cable Pulldown 2×12–15',
      'Single-Arm Dumbbell Biceps Curl 3×10–12 each side',
      'Hammer Curl 2×10–12',
      'Preacher Curl 2×10–12',
    ])
    expect(written(2)).toEqual(['Barbell Squat 3×8–10', 'Leg Press 3×10–12', 'Leg Extension 2×10–15', 'Lying Leg Curl 3×10–15', 'Lunges 2×10 each side'])
    expect(written(3)).toEqual([
      'Overhead Shoulder Press 3×8–10',
      'Dumbbell Lateral Raise 3×12–15',
      'Rear Delt Lateral Raise 3×12–15',
      'Rope Face Pull 2×12–15',
      'Dumbbell Shrugs 3×10–15',
      'Reverse Wrist Curl 2×12–15',
      'Seated Wrist Curl 2×12–15',
    ])
    expect(written(4)).toEqual([
      'Barbell Chest Press 2×8–12',
      'Machine Chest Fly 2×10–15',
      'Bent-Over Barbell Row 3×8–12',
      'Hammer Curl 2×10–12',
      'Rope Cable Biceps Curl 2×10–12',
      'Close-Grip Straight-Bar Cable Pushdown 2×10–15',
    ])
  })

  it('keeps the two exercises that still need identifying open', () => {
    const [press] = day(4)!.exercises
    expect(press.question).toContain('Drinking barbell')
    expect(routine.unassigned.map(({ name }) => name)).toEqual(['Single-Arm Cable Exercise'])
    expect(routine.unassigned[0].question).toBeTruthy()
    expect(routine.unassigned[0].candidates).toHaveLength(4)
  })

  it('has drop-set notes ready for the Friday triceps exercise', () => {
    expect(day(4)!.exercises.at(-1)).toMatchObject({ group: 'Triceps', dropNotes: expect.stringMatching(/drop set/i) })
  })

  it('invents no target weights and shows a demonstration for every scheduled exercise', () => {
    const scheduled = routine.workouts.flatMap((workout) => workout.exercises)
    expect(scheduled.every(({ weight, weights }) => weight === null && weights === null)).toBe(true)
    expect(scheduled.every(({ demo }) => demo !== null && exercises.has(demo))).toBe(true)
    expect(new Set([...scheduled, ...routine.unassigned].map(({ id }) => id)).size).toBe(scheduled.length + 1)
  })
})

describe('meal plan', () => {
  const plan = startingMeals()

  it('has the seven meals of the day, with only the bedtime milk optional', () => {
    expect(plan.slots.map(({ name }) => name)).toEqual(['Morning / pre-workout', 'Breakfast', 'Mid-morning snack', 'Lunch', 'Evening snack', 'Dinner', 'Bedtime milk'])
    expect(plan.slots.filter(({ optional }) => optional).map(({ id }) => id)).toEqual(['milk'])
  })

  it('offers something for every diet at every meal', () => {
    for (const slot of plan.slots) for (const diet of ['veg', 'egg', 'nonveg'] as const) expect(slot.options.some((option) => suits(option, diet))).toBe(true)
  })

  it('adds up to a weight-gain day that stays affordable', () => {
    const chosen = plan.slots.map((slot) => slot.options.find(({ id }) => id === slot.chosen)!)
    const total = (key: 'kcal' | 'protein' | 'cost') => chosen.reduce((sum, option) => sum + option[key], 0)
    expect(total('kcal')).toBeGreaterThan(2700)
    expect(total('kcal')).toBeLessThan(3100)
    expect(total('protein')).toBeGreaterThan(110)
    expect(total('cost')).toBeLessThan(250)
  })

  it('writes portions in plain words', () => {
    const [oats] = plan.slots[0].options.slice(1)
    expect(oats.items).toBe('½ bowl of oats (50 g dry), ½ glass of toned milk (250 ml)')
    expect(plan.slots[3].options[0].items).toBe('1½ cups of cooked rice, 1 cup of dal, 1 cup of vegetable poriyal, 1 cup of curd, chicken curry (100 g cooked)')
  })
})
