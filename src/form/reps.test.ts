import { describe, expect, it } from 'vitest'
import { findReps, phaseSeconds, smooth } from './reps'

const FPS = 10
/** A wave between 0 and `height` with `reps` peaks, `seconds` each. */
const set = (reps: number, seconds = 4, height = 100) => Array.from({ length: reps * seconds * FPS + 1 }, (_, i) => (height * (1 - Math.cos((2 * Math.PI * i) / (seconds * FPS)))) / 2)
const timesOf = (values: readonly unknown[]) => values.map((_, i) => i / FPS)

describe('smooth', () => {
  it('removes a single wild value and keeps the length', () => {
    const calm = smooth([10, 10, 90, 10, 10, 10])
    expect(calm).toHaveLength(6)
    expect(Math.max(...calm)).toBe(10)
  })
})

describe('findReps', () => {
  it('counts repetitions and finds the turning points', () => {
    const values = set(6)
    const reps = findReps(values, timesOf(values), 30)
    expect(reps).toHaveLength(6)
    expect(reps[2].peak / FPS).toBeCloseTo(10, 0)
    expect(values[reps[2].to]).toBeLessThan(2)
  })

  it('also counts repetitions that stay short', () => {
    const values = set(5, 3, 45).map((value) => value + 20)
    expect(findReps(values, timesOf(values), 30)).toHaveLength(5)
  })

  it('finds nothing when hardly anything moves', () => {
    const values = set(5, 3, 12)
    expect(findReps(values, timesOf(values), 30)).toEqual([])
    expect(findReps([], [], 30)).toEqual([])
  })

  it('does not count a repetition that never comes back', () => {
    const values = [...set(3), ...Array.from({ length: 21 }, (_, i) => i * 5), ...Array<number>(30).fill(100)]
    expect(findReps(values, timesOf(values), 30)).toHaveLength(3)
  })
})

describe('phaseSeconds', () => {
  it('tells a slow way down from a quick one', () => {
    const out = Array.from({ length: 10 }, (_, i) => i * 10)
    const slow = [...out, ...Array.from({ length: 21 }, (_, i) => 100 - i * 5)]
    const quick = [...out, ...Array.from({ length: 5 }, (_, i) => 100 - i * 25)]
    const time = (values: number[]) => phaseSeconds(values, timesOf(values), { from: 0, peak: 10, to: values.length - 1 }, 'back')
    expect(time(slow)).toBeGreaterThan(1.8)
    expect(time(quick)).toBeLessThan(0.7)
  })
})
