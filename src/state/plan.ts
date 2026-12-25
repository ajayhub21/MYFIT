import { addDays, type DateKey, daysBetween, weekdayOf, weekOf } from '../lib/dates'
import type { AppData, PlannedDay, PlannedExercise, Routine, Session, Workout } from './types'

export interface DayPlan extends PlannedDay {
  /** null on rest days, and for days that have passed. */
  workout: Workout | null
  /** Changed for this date only. */
  moved: boolean
}

/** What is planned on a date. Days that have passed keep the plan they had. */
export function planFor(routine: Routine, date: DateKey): DayPlan {
  const past = routine.past[date]
  if (past) return { ...past, workout: null, moved: false }
  const moved = date in routine.moves
  const id = moved ? routine.moves[date] : routine.week[weekdayOf(date)]
  const workout = routine.workouts.find((entry) => entry.id === id) ?? null
  return { name: workout?.name ?? 'Rest', kind: workout?.kind ?? 'rest', workout, moved }
}

/** Days before today whose plan has not been written down yet. */
export function daysToClose(routine: Routine, today: DateKey): Record<DateKey, PlannedDay> {
  const open: Record<DateKey, PlannedDay> = {}
  for (let date = routine.since; date < today; date = addDays(date, 1)) {
    if (routine.past[date]) continue
    const { name, kind } = planFor(routine, date)
    open[date] = { name, kind }
  }
  return open
}

/** Exchanges the plans of two dates. */
export const swapDates = (routine: Routine, a: DateKey, b: DateKey): Record<DateKey, string | null> => ({
  [a]: planFor(routine, b).workout?.id ?? null,
  [b]: planFor(routine, a).workout?.id ?? null,
})

export function nextWorkout(routine: Routine, after: DateKey): { date: DateKey; plan: DayPlan } | null {
  for (let i = 1; i <= 14; i++) {
    const date = addDays(after, i)
    const plan = planFor(routine, date)
    if (plan.kind === 'training') return { date, plan }
  }
  return null
}

/** Muscle groups in the order they are trained. */
export const groupsOf = (exercises: readonly { group: string }[]): string[] => [...new Set(exercises.map(({ group }) => group))]

export const setCount = (exercise: PlannedExercise): number => exercise.warmups + exercise.sets + exercise.drops

/** Rough length in seconds: about 40 seconds of work per set, plus the rest and a minute to change stations. */
export function estimateSeconds(exercises: readonly PlannedExercise[]): number {
  return exercises.reduce((total, exercise) => {
    const work = exercise.unit === 'reps' ? 40 : ((exercise.min + exercise.max) / 2) * (exercise.unit === 'minutes' ? 60 : 1)
    return total + setCount(exercise) * (work * (exercise.perSide ? 2 : 1) + exercise.rest) + (exercise.unit === 'reps' ? 60 : 0)
  }, 0)
}

/* -------------------------------------------------------------------------- */
/* Attendance                                                                 */
/* -------------------------------------------------------------------------- */

export type DayStatus = 'trained' | 'recovered' | 'missed' | 'planned' | 'optional' | 'rest' | 'blank'

export interface DayRecord {
  date: DateKey
  plan: DayPlan
  sessions: Session[]
  /** Marked by hand as a gym day. */
  marked: boolean
  status: DayStatus
}

type Recorded = Pick<AppData, 'routine' | 'training' | 'days'>

const trainedOn = ({ training, days }: Recorded, date: DateKey): boolean =>
  Boolean(days[date]?.gym) || training.history.some((session) => session.date === date && session.kind === 'training')

export function dayRecord(data: Recorded, date: DateKey, today: DateKey): DayRecord {
  const plan = planFor(data.routine, date)
  const sessions = data.training.history.filter((session) => session.date === date)
  const marked = Boolean(data.days[date]?.gym)
  const status = (): DayStatus => {
    if (trainedOn(data, date)) return 'trained'
    if (sessions.length) return 'recovered'
    if (date < data.routine.since) return 'blank'
    if (plan.kind === 'rest') return 'rest'
    if (plan.kind === 'recovery') return date < today ? 'rest' : 'optional'
    if (date >= today) return 'planned'
    // Done on another day of the same week: not missed.
    const week = weekOf(date)
    return data.training.history.some((session) => session.name === plan.name && week.includes(session.date)) ? 'rest' : 'missed'
  }
  return { date, plan, sessions, marked, status: status() }
}

export const gymDaysIn = (data: Recorded, dates: readonly DateKey[]): number => dates.filter((date) => trainedOn(data, date)).length

export interface WeekProgress {
  planned: number
  done: number
}

/** Workouts done and planned in a week. The first week counts from the first day of use. */
export function weekProgress(data: Recorded, date: DateKey): WeekProgress {
  const week = weekOf(date).filter((day) => day >= data.routine.since)
  return { planned: week.filter((day) => planFor(data.routine, day).kind === 'training').length, done: gymDaysIn(data, week) }
}

/**
 * Share of planned workouts done over this week and the three before it, 0 to 1. Counts from the
 * first day of use, and today only once it is done. null while there is nothing to count.
 */
export function consistency(data: Recorded, today: DateKey): number | null {
  let [planned, done] = [0, 0]
  for (let week = 0; week < 4; week++) {
    const due = weekOf(addDays(today, -7 * week)).filter(
      (date) => date >= data.routine.since && (date < today || (date === today && trainedOn(data, date))) && planFor(data.routine, date).kind === 'training',
    ).length
    planned += due
    done += Math.min(due, gymDaysIn(data, weekOf(addDays(today, -7 * week)).filter((date) => date <= today)))
  }
  return planned ? done / planned : null
}

/* -------------------------------------------------------------------------- */
/* Body weight                                                                */
/* -------------------------------------------------------------------------- */

export interface WeightTrend {
  latest: number
  /** Kilograms still to go. Negative once past the goal. */
  left: number
  /** Average change per week over the last few weeks, or null with too little to go on. */
  perWeek: number | null
}

/** Uses a straight-line fit over the last five weeks, so one heavy dinner does not swing it. */
export function weightTrend(body: AppData['body'], target: number): WeightTrend | null {
  const last = body.at(-1)
  if (!last) return null
  const recent = body.map(({ date, kg }) => ({ day: daysBetween(last.date, date), kg })).filter(({ day }) => day > -35)
  const spread = -recent[0].day
  let perWeek: number | null = null
  if (recent.length >= 3 && spread >= 7) {
    const meanDay = recent.reduce((sum, { day }) => sum + day, 0) / recent.length
    const meanKg = recent.reduce((sum, { kg }) => sum + kg, 0) / recent.length
    const slope = recent.reduce((sum, { day, kg }) => sum + (day - meanDay) * (kg - meanKg), 0) / recent.reduce((sum, { day }) => sum + (day - meanDay) ** 2, 0)
    perWeek = slope * 7
  }
  return { latest: last.kg, left: target - last.kg, perWeek }
}
