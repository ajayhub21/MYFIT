/** Calendar days as plain local text, YYYY-MM-DD, so they never shift with the time zone. */
export type DateKey = string

const pad = (n: number) => String(n).padStart(2, '0')

export const toKey = (date: Date): DateKey => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Noon, so adding days is safe where clocks change. */
export function fromKey(key: DateKey): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export const isDateKey = (value: unknown): value is DateKey =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toKey(fromKey(value)) === value

export function addDays(key: DateKey, days: number): DateKey {
  const date = fromKey(key)
  date.setDate(date.getDate() + days)
  return toKey(date)
}

export const daysBetween = (from: DateKey, to: DateKey): number => Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000)

/** 0 = Monday … 6 = Sunday. */
export const weekdayOf = (key: DateKey): number => (fromKey(key).getDay() + 6) % 7

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

/** The Monday to Sunday around a date. */
export function weekOf(key: DateKey): DateKey[] {
  const monday = addDays(key, -weekdayOf(key))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export const monthOf = (key: DateKey): string => key.slice(0, 7)

export function addMonths(month: string, count: number): string {
  const [year, index] = month.split('-').map(Number)
  return toKey(new Date(year, index - 1 + count, 1, 12)).slice(0, 7)
}

/** Whole weeks, Monday first, that cover a month. */
export function monthGrid(month: string): DateKey[][] {
  const weeks: DateKey[][] = []
  let week = weekOf(`${month}-01`)
  do {
    weeks.push(week)
    week = weekOf(addDays(week[0], 7))
  } while (monthOf(week[0]) === month)
  return weeks
}

const formats = {
  weekday: new Intl.DateTimeFormat('en-GB', { weekday: 'long' }),
  weekdayShort: new Intl.DateTimeFormat('en-GB', { weekday: 'short' }),
  day: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }),
  dayShort: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }),
  full: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  short: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  month: new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }),
}

export const formatDate = (key: DateKey, style: keyof typeof formats): string => formats[style].format(fromKey(key))
export const formatMonth = (month: string): string => formats.month.format(fromKey(`${month}-01`))

/** "Today", "Yesterday", "Tomorrow", or "Mon 21 Dec". */
export function relativeDay(key: DateKey, today: DateKey): string {
  const days = daysBetween(today, key)
  if (days === 0) return 'Today'
  if (days === -1) return 'Yesterday'
  if (days === 1) return 'Tomorrow'
  return `${formatDate(key, 'weekdayShort')} ${formatDate(key, 'dayShort')}`
}

const clock = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
export const formatTime = (time: number): string => clock.format(time)

/** 75 → "1:15". */
export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  return hours ? `${hours}:${pad(minutes)}:${pad(whole % 60)}` : `${minutes}:${pad(whole % 60)}`
}

/** 4200 → "1 h 10 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
}
