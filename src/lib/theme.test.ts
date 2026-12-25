import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { followClock, getTheme, getThemeMode, nextChange, setThemeMode, THEME_STORAGE_KEY, themeForTime, toggleTheme } from './theme'

const at = (hour: number, minute = 0) => new Date(2026, 11, 25, hour, minute)

describe('sun and moon', () => {
  let stop = () => {}

  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
  })
  afterEach(() => {
    stop()
    vi.useRealTimers()
  })

  const openAt = (date: Date) => {
    vi.setSystemTime(date)
    setThemeMode('auto')
    stop = followClock()
  }

  it('is day from 6 in the morning until 6 in the evening', () => {
    expect(themeForTime(at(5, 59))).toBe('dark')
    expect(themeForTime(at(6))).toBe('light')
    expect(themeForTime(at(17, 59))).toBe('light')
    expect(themeForTime(at(18))).toBe('dark')
  })

  it('knows when the sun next rises or sets', () => {
    expect(nextChange(at(3))).toEqual(at(6))
    expect(nextChange(at(9, 30))).toEqual(at(18))
    expect(nextChange(at(22))).toEqual(new Date(2026, 11, 26, 6))
  })

  it('changes by itself while the app stays open', () => {
    openAt(at(17, 30))
    expect(getTheme()).toBe('light')
    vi.advanceTimersByTime(31 * 60_000)
    expect(getTheme()).toBe('dark')
    vi.advanceTimersByTime(12 * 3_600_000)
    expect(getTheme()).toBe('light')
  })

  it('lets a tap win until the next sunrise or sunset', () => {
    openAt(at(10))
    toggleTheme()
    expect(getTheme()).toBe('dark')
    expect(getThemeMode()).toBe('auto')
    vi.advanceTimersByTime(9 * 3_600_000)
    expect(getTheme()).toBe('dark')
    vi.advanceTimersByTime(12 * 3_600_000)
    expect(getTheme()).toBe('light')
  })

  it('stays put when one theme is chosen in the settings', () => {
    openAt(at(10))
    setThemeMode('dark')
    vi.advanceTimersByTime(24 * 3_600_000)
    expect(getTheme()).toBe('dark')
    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!)).toEqual({ mode: 'dark' })
  })
})
