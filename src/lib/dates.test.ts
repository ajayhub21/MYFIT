// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysBetween, formatClock, formatDuration, fromKey, isDateKey, monthGrid, relativeDay, toKey, weekdayOf, weekOf } from './dates'

describe('dates', () => {
  it('uses the local day, even just before midnight', () => {
    expect(toKey(new Date(2026, 11, 25, 23, 59))).toBe('2026-12-25')
    expect(toKey(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01')
  })

  it('steps over months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7)
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
  })

  it('starts weeks on Monday', () => {
    expect(weekdayOf('2026-12-25')).toBe(4)
    expect(weekOf('2026-12-27')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'])
  })

  it('covers a month in whole weeks', () => {
    const grid = monthGrid('2026-12')
    expect(grid[0][0]).toBe('2026-11-30')
    expect(grid.at(-1)?.at(-1)).toBe('2027-01-03')
    expect(grid.every((week) => week.length === 7)).toBe(true)
    // February 2027 starts on a Monday and fills exactly four weeks.
    expect(monthGrid('2027-02')).toHaveLength(4)
  })

  it('tells real dates from text', () => {
    expect(isDateKey('2026-12-25')).toBe(true)
    expect(isDateKey('2026-02-30')).toBe(false)
    expect(isDateKey('25-12-2026')).toBe(false)
    expect(isDateKey(null)).toBe(false)
  })

  it('writes days and times the way people say them', () => {
    expect(relativeDay('2026-12-25', '2026-12-25')).toBe('Today')
    expect(relativeDay('2026-12-24', '2026-12-25')).toBe('Yesterday')
    expect(relativeDay('2026-12-28', '2026-12-25')).toBe('Mon 28 Dec')
    expect(formatClock(75)).toBe('1:15')
    expect(formatClock(3725)).toBe('1:02:05')
    expect(formatClock(-4)).toBe('0:00')
    expect(formatDuration(4200)).toBe('1 h 10 min')
    expect(formatDuration(20)).toBe('1 min')
    expect(fromKey('2026-12-25').getHours()).toBe(12)
  })
})
