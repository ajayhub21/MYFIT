import { describe, expect, it } from 'vitest'
import { dateTicks, niceTicks, valueRange } from './scale'

describe('chart scales', () => {
  it('uses round numbers that cover the range', () => {
    expect(niceTicks(54.2, 66.1)).toEqual([50, 55, 60, 65, 70])
    expect(niceTicks(0, 5, 5)).toEqual([0, 1, 2, 3, 4, 5])
    for (const [min, max] of [[54.2, 66.1], [0.1, 0.3], [12, 480], [40, 41]]) {
      const ticks = niceTicks(min, max)
      expect(ticks[0]).toBeLessThanOrEqual(min)
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max)
      expect(ticks.length).toBeLessThanOrEqual(8)
    }
    expect(niceTicks(5, 5)).toEqual([5])
  })

  it('leaves air around a flat line', () => {
    expect(valueRange([55, 55])).toEqual([54, 56])
    expect(valueRange([0, 0.5])[0]).toBe(0)
  })

  it('spreads dates evenly', () => {
    expect(dateTicks('2026-12-01', '2026-12-31', 3)).toEqual(['2026-12-01', '2026-12-16', '2026-12-31'])
    expect(dateTicks('2026-12-01', '2026-12-02', 4)).toEqual(['2026-12-01', '2026-12-02'])
    expect(dateTicks('2026-12-01', '2026-12-01', 4)).toEqual(['2026-12-01'])
  })
})
