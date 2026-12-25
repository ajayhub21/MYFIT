import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'
/** `auto` follows the clock: sun by day, moon by night. */
export type ThemeMode = 'auto' | Theme

export const THEME_STORAGE_KEY = 'myfit-theme'
export const DAY_STARTS = 6
export const NIGHT_STARTS = 18

interface Saved {
  mode: ThemeMode
  /** A tap on the header toggle lasts until the next sunrise or sunset, then the clock takes over again. */
  override?: { theme: Theme; until: number }
}

const THEME_COLORS: Record<Theme, string> = { dark: '#040a14', light: '#eef6f9' }
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined

export function themeForTime(date: Date): Theme {
  const hour = date.getHours()
  return hour >= DAY_STARTS && hour < NIGHT_STARTS ? 'light' : 'dark'
}

/** The next moment the sun rises or sets. */
export function nextChange(date: Date): Date {
  const next = new Date(date)
  next.setMinutes(0, 0, 0)
  if (date.getHours() < DAY_STARTS) next.setHours(DAY_STARTS)
  else if (date.getHours() < NIGHT_STARTS) next.setHours(NIGHT_STARTS)
  else {
    next.setDate(next.getDate() + 1)
    next.setHours(DAY_STARTS)
  }
  return next
}

function read(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null') as Saved | null
    if (saved && ['auto', 'light', 'dark'].includes(saved.mode)) return saved
  } catch {
    /* unreadable or blocked storage: follow the clock */
  }
  return { mode: 'auto' }
}

function write(saved: Saved): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(saved))
  } catch {
    /* storage unavailable (private mode): the theme still applies for this visit */
  }
}

let current: Saved = read()

function resolve(now = new Date()): Theme {
  if (current.mode !== 'auto') return current.mode
  if (current.override && current.override.until > now.getTime()) return current.override.theme
  return themeForTime(now)
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function getThemeMode(): ThemeMode {
  return current.mode
}

function apply(): void {
  const theme = resolve()
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  listeners.forEach((listener) => listener())
}

export function setThemeMode(mode: ThemeMode): void {
  current = { mode }
  write(current)
  apply()
}

export function toggleTheme(): void {
  const next: Theme = getTheme() === 'dark' ? 'light' : 'dark'
  const now = new Date()
  if (current.mode !== 'auto') current = { mode: next }
  else if (next === themeForTime(now)) current = { mode: 'auto' }
  else current = { mode: 'auto', override: { theme: next, until: nextChange(now).getTime() } }
  write(current)
  apply()
}

/** Keeps the theme in step with the clock while the app stays open. */
export function followClock(): () => void {
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(tick, Math.max(nextChange(new Date()).getTime() - Date.now(), 0) + 1000)
  }
  const tick = () => {
    apply()
    schedule()
  }
  // Timers sleep with the phone, so check again whenever the app comes back.
  const onVisible = () => document.visibilityState === 'visible' && tick()
  tick()
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => 'dark')
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, getThemeMode, () => 'auto')
}
