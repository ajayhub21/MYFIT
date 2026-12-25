import { addDays, type DateKey, weekOf } from '../lib/dates'
import { formatSigned } from '../lib/format'
import { gymDaysIn, planFor, type WeightTrend } from './plan'
import { bestSet, estimatedMax, simple } from './session'
import type { AppData, LoggedExercise, LoggedSet, Session, Unit } from './types'

/* -------------------------------------------------------------------------- */
/* Body weight                                                                */
/* -------------------------------------------------------------------------- */

/** The day the target would be reached at the current pace, or null when that says nothing useful. */
export function reachesTarget({ left, perWeek }: WeightTrend, today: DateKey): DateKey | null {
  if (left <= 0 || perWeek === null || perWeek < 0.05) return null
  const weeks = left / perWeek
  return weeks > 104 ? null : addDays(today, Math.ceil(weeks * 7))
}

export interface Advice {
  tone: 'good' | 'more' | 'less' | 'wait'
  title: string
  text: string
}

/** Slow gain is mostly muscle: roughly a quarter to half a kilogram a week is the usual advice. */
export function gainAdvice(trend: WeightTrend | null): Advice {
  if (!trend || (trend.perWeek === null && trend.left > 0))
    return { tone: 'wait', title: 'Weigh in twice a week', text: 'In the morning, before eating. After three weigh-ins over a week or more, this shows whether to eat more or less.' }
  if (trend.left <= 0) return { tone: 'good', title: 'You reached your target', text: 'Keep eating about this much to hold it, or set a new target in your profile.' }
  const pace = `${formatSigned(trend.perWeek!)} kg a week`
  if (trend.perWeek! < 0.2)
    return { tone: 'more', title: 'Eat a little more', text: `Your weight is changing by ${pace}. Add about 250 kcal a day: a glass of milk with 2 dates and half a handful of peanuts is enough. Check again in two weeks.` }
  if (trend.perWeek! > 0.55) return { tone: 'less', title: 'A bit too fast', text: `You are gaining ${pace}. Above half a kilogram, more of it is fat. Take away about 200 kcal a day, for example the bedtime milk.` }
  return { tone: 'good', title: 'Right on track', text: `You are gaining ${pace}, a good pace for building muscle. Keep eating like this.` }
}

/* -------------------------------------------------------------------------- */
/* Strength                                                                   */
/* -------------------------------------------------------------------------- */

export interface StrengthPoint {
  date: DateKey
  sessionId: string
  /** Estimated one-rep maximum, or the most reps or time without weight. */
  value: number
  set: LoggedSet
}

export interface Strength {
  /** Stable while the exercise keeps its place in the routine or its name. */
  key: string
  name: string
  demo: string | null
  group: string
  unit: Unit
  weighted: boolean
  points: StrengthPoint[]
  /** Change from the first time to the latest, as a share. null with only one day. */
  change: number | null
}

function topSet(exercise: LoggedExercise, weighted: boolean): LoggedSet | null {
  if (weighted) return bestSet(exercise)
  const sets = exercise.sets.filter(({ kind, amount }) => kind !== 'warmup' && amount)
  return sets.length ? sets.reduce((best, set) => (set.amount! > best.amount! ? set : best)) : null
}

/** How every exercise developed, the most recent first. An exercise that was renamed stays one line. */
export function strengthOf(history: readonly Session[]): Strength[] {
  const groups: { ids: Set<string>; names: Set<string>; done: { session: Session; exercise: LoggedExercise }[] }[] = []
  for (const session of history) {
    if (session.kind === 'recovery') continue
    for (const exercise of session.exercises) {
      if (!exercise.sets.length) continue
      const name = simple(exercise.name)
      let group = groups.find(({ ids, names }) => (exercise.plannedId !== null && ids.has(exercise.plannedId)) || names.has(name))
      if (!group) groups.push((group = { ids: new Set(), names: new Set(), done: [] }))
      if (exercise.plannedId) group.ids.add(exercise.plannedId)
      group.names.add(name)
      group.done.push({ session, exercise })
    }
  }
  return groups
    .map(({ done, ids, names }): Strength => {
      const { name, demo, group, unit } = done.at(-1)!.exercise
      const weighted = done.some(({ exercise }) => bestSet(exercise) !== null)
      const points: StrengthPoint[] = []
      for (const { session, exercise } of done) {
        const set = topSet(exercise, weighted)
        if (!set) continue
        const point = { date: session.date, sessionId: session.id, set, value: weighted ? estimatedMax(set) : set.amount! }
        // Twice on one day: the better one counts.
        if (points.at(-1)?.date !== session.date) points.push(point)
        else if (point.value > points.at(-1)!.value) points[points.length - 1] = point
      }
      return { key: [...ids][0] ?? [...names][0], name, demo, group, unit, weighted, points, change: points.length > 1 ? points.at(-1)!.value / points[0].value - 1 : null }
    })
    .filter(({ points }) => points.length > 0)
    .sort((a, b) => b.points.at(-1)!.date.localeCompare(a.points.at(-1)!.date))
}

/* -------------------------------------------------------------------------- */
/* Attendance                                                                 */
/* -------------------------------------------------------------------------- */

export interface WeekCount {
  monday: DateKey
  days: number
  planned: number
}

/** Gym days per week, oldest first. Ends with the current week. */
export function weeklyGymDays(data: Pick<AppData, 'routine' | 'training' | 'days'>, today: DateKey, weeks = 12): WeekCount[] {
  return Array.from({ length: weeks }, (_, i) => {
    const week = weekOf(addDays(today, -7 * (weeks - 1 - i)))
    const known = week.filter((date) => date >= data.routine.since)
    return { monday: week[0], days: gymDaysIn(data, week), planned: known.filter((date) => planFor(data.routine, date).kind === 'training').length }
  })
}
