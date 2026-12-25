import { startingMeals } from '../data/meals'
import { startingRoutine } from '../data/routine'
import { type DateKey, isDateKey, toKey } from '../lib/dates'
import { newId } from '../lib/format'
import { startingSettings } from './slices'
import type { AppData, DayLog, EatenMeal, FormCheck, LoggedExercise, LoggedSet, MealOption, MealSlot, Note, PlannedDay, PlannedExercise, Portion, Session, WeighIn, Workout } from './types'

export const STORAGE_KEY = 'myfit-data'
/** Raise this when the shape of the data changes, and convert older data in `readData`. */
export const VERSION = 2

/** The same envelope is used in the browser's storage and in backup files. */
interface Envelope {
  app: 'MYFIT'
  version: number
  savedAt: number
  data: AppData
}

/* -------------------------------------------------------------------------- */
/* Reading: nothing from storage or a file is trusted until it has been checked */
/* -------------------------------------------------------------------------- */

type Fields = Record<string, unknown>
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const fieldsOf = (value: unknown): Fields => (isObject(value) ? value : {})
const text = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value.slice(0, 5000) : fallback)
const number = (value: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(Math.max(value, min), max) : fallback
const numberOrNull = (value: unknown, max = 100_000): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.min(value, max) : null)
const flag = (value: unknown, fallback = false): boolean => (typeof value === 'boolean' ? value : fallback)
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => (options.includes(value as T) ? (value as T) : fallback)
const listOf = <T>(value: unknown, read: (item: unknown) => T | null): T[] => (Array.isArray(value) ? value.map(read).filter((item): item is T => item !== null) : [])
const idOf = (fields: Fields): string => text(fields.id) || newId()

function byDate<T>(value: unknown, read: (item: unknown) => T): Record<DateKey, T> {
  return Object.fromEntries(Object.entries(fieldsOf(value)).filter(([key]) => isDateKey(key)).map(([key, item]) => [key, read(item)]))
}

const units = ['reps', 'seconds', 'minutes'] as const
const kinds = ['training', 'recovery'] as const
const diets = ['veg', 'egg', 'nonveg'] as const
const activities = ['sitting', 'moving', 'heavy'] as const

function readPlanned(value: unknown): PlannedExercise | null {
  if (!isObject(value)) return null
  const min = number(value.min, 8, 0, 1000)
  return {
    id: idOf(value),
    name: text(value.name, 'Exercise'),
    demo: text(value.demo) || null,
    group: text(value.group, 'Chest'),
    sets: Math.round(number(value.sets, 3, 1, 20)),
    min,
    max: Math.max(min, number(value.max, 12, 0, 1000)),
    unit: oneOf(value.unit, units, 'reps'),
    perSide: flag(value.perSide),
    weight: numberOrNull(value.weight, 1000),
    weights: Array.isArray(value.weights) ? value.weights.map((weight) => numberOrNull(weight, 1000)) : null,
    warmups: Math.round(number(value.warmups, 0, 0, 10)),
    drops: Math.round(number(value.drops, 0, 0, 10)),
    rest: number(value.rest, 90, 0, 900),
    notes: text(value.notes),
    dropNotes: text(value.dropNotes),
    question: text(value.question) || null,
    candidates: listOf(value.candidates, (item) => text(item) || null),
  }
}

function readWorkout(value: unknown): Workout | null {
  if (!isObject(value)) return null
  return { id: idOf(value), name: text(value.name, 'Workout'), kind: oneOf(value.kind, kinds, 'training'), notes: text(value.notes), exercises: listOf(value.exercises, readPlanned) }
}

function readSet(value: unknown): LoggedSet | null {
  if (!isObject(value)) return null
  return { kind: oneOf(value.kind, ['work', 'warmup', 'drop'] as const, 'work'), weight: numberOrNull(value.weight, 1000), amount: numberOrNull(value.amount, 100_000), done: flag(value.done) }
}

function readLogged(value: unknown): LoggedExercise | null {
  if (!isObject(value)) return null
  return {
    id: idOf(value),
    plannedId: text(value.plannedId) || null,
    name: text(value.name, 'Exercise'),
    demo: text(value.demo) || null,
    group: text(value.group),
    unit: oneOf(value.unit, units, 'reps'),
    perSide: flag(value.perSide),
    min: number(value.min, 8, 0, 1000),
    max: number(value.max, 12, 0, 1000),
    rest: number(value.rest, 90, 0, 900),
    notes: text(value.notes),
    dropNotes: text(value.dropNotes),
    note: text(value.note),
    sets: listOf(value.sets, readSet),
  }
}

function readSession(value: unknown): Session | null {
  if (!isObject(value) || !isDateKey(value.date)) return null
  const startedAt = numberOrNull(value.startedAt, Number.MAX_SAFE_INTEGER)
  if (startedAt === null) return null
  const exercises = listOf(value.exercises, readLogged)
  return {
    id: idOf(value),
    date: value.date,
    workoutId: text(value.workoutId) || null,
    name: text(value.name, 'Workout'),
    kind: oneOf(value.kind, kinds, 'training'),
    startedAt,
    endedAt: numberOrNull(value.endedAt, Number.MAX_SAFE_INTEGER),
    planned: number(value.planned, exercises.reduce((sum, { sets }) => sum + sets.length, 0), 0, 1000),
    exercises,
    note: text(value.note),
  }
}

const readEaten = (value: unknown): EatenMeal => {
  const fields = fieldsOf(value)
  return { title: text(fields.title, 'Meal'), kcal: number(fields.kcal, 0), protein: number(fields.protein, 0), cost: number(fields.cost, 0) }
}

function readPortion(value: unknown): Portion | null {
  if (!isObject(value) || !text(value.food) || !text(value.unit)) return null
  return { food: text(value.food), unit: text(value.unit), amount: number(value.amount, 1, 0, 10_000) }
}

const readDay = (value: unknown): DayLog => {
  const fields = fieldsOf(value)
  return {
    eaten: Object.fromEntries(Object.entries(fieldsOf(fields.eaten)).map(([slot, meal]) => [slot, readEaten(meal)])),
    extras: listOf(fields.extras, (item) => {
      if (!isObject(item)) return null
      const portion = readPortion(item.portion)
      return { ...readEaten(item), id: idOf(item), ...(portion && { portion }) }
    }),
    water: number(fields.water, 0, 0, 20_000),
    gym: flag(fields.gym),
  }
}

function readOption(value: unknown): MealOption | null {
  if (!isObject(value)) return null
  return { ...readEaten(value), id: idOf(value), items: text(value.items), diet: oneOf(value.diet, diets, 'veg'), ...(value.own === true && { own: true }) }
}

/** Calories of the ready-made meals in version 1, which had no mark for meals changed by hand. */
const firstMeals: Record<string, number> = {
  'pre-dates': 174, 'pre-oats': 169, 'pre-toast': 245, 'breakfast-idli-egg': 566, 'breakfast-idli': 558, 'breakfast-dosa': 546, 'breakfast-pongal': 598, 'breakfast-oats': 538, 'snack-shake': 348, 'snack-peanuts': 280, 'snack-gram': 298, 'lunch-chicken': 868, 'lunch-egg': 898, 'lunch-soya': 818, 'lunch-fish': 798, 'evening-chana': 245, 'evening-gram': 248, 'evening-egg': 286, 'dinner-egg': 590, 'dinner-dal': 630, 'dinner-paneer': 640, 'dinner-chicken': 560, 'dinner-dosa': 715, 'milk-plain': 148, 'milk-dates': 217,
}
/** Version 1: ready-made meals get the improved numbers, meals changed by hand are marked. */
function upgradeMeals(slots: MealSlot[]): MealSlot[] {
  const latest = new Map(startingMeals().slots.flatMap(({ options }) => options.map((option) => [option.id, option])))
  const upgrade = (option: MealOption): MealOption => (option.kcal === firstMeals[option.id] ? latest.get(option.id)! : { ...option, own: true })
  return slots.map((slot) => ({ ...slot, options: slot.options.map(upgrade) }))
}

function readSlot(value: unknown): MealSlot | null {
  if (!isObject(value)) return null
  const options = listOf(value.options, readOption)
  if (!options.length) return null
  const chosen = text(value.chosen)
  return {
    id: idOf(value),
    name: text(value.name, 'Meal'),
    time: /^\d{2}:\d{2}$/.test(text(value.time)) ? text(value.time) : '08:00',
    optional: flag(value.optional),
    options,
    chosen: options.some(({ id }) => id === chosen) ? chosen : options[0].id,
  }
}

function readNote(value: unknown): Note | null {
  if (!isObject(value) || !isDateKey(value.date)) return null
  return { id: idOf(value), date: value.date, at: number(value.at, 0), topic: oneOf(value.topic, ['general', 'workout', 'food'] as const, 'general'), text: text(value.text) }
}

function readCheck(value: unknown): FormCheck | null {
  if (!isObject(value) || !isDateKey(value.date)) return null
  return {
    id: idOf(value),
    date: value.date,
    at: number(value.at, 0),
    demo: text(value.demo),
    name: text(value.name, 'Exercise'),
    reps: number(value.reps, 0, 0, 1000),
    findings: listOf(value.findings, (item) => (isObject(item) ? { rule: text(item.rule), good: flag(item.good), detail: text(item.detail), ...(typeof item.at === 'number' && { at: item.at }) } : null)),
    video: flag(value.video),
  }
}

const readWeighIn = (value: unknown): WeighIn | null =>
  isObject(value) && isDateKey(value.date) && typeof value.kg === 'number' && value.kg > 0 && value.kg < 500 ? { date: value.date, kg: value.kg } : null

/** Turns anything into valid app data. Missing or damaged parts fall back to a fresh start for that part only. */
export function readData(value: unknown, version = VERSION): AppData {
  const data = fieldsOf(value)
  const today = toKey(new Date())

  const routine = fieldsOf(data.routine)
  const fresh = startingRoutine(isDateKey(routine.since) ? routine.since : today)
  const workouts = Array.isArray(routine.workouts) ? listOf(routine.workouts, readWorkout) : fresh.workouts
  const known = (id: unknown): string | null => (workouts.some((workout) => workout.id === id) ? (id as string) : null)

  const training = fieldsOf(data.training)
  const live = fieldsOf(training.live)
  const liveSession = readSession(live.session)
  const rest = fieldsOf(live.rest)

  const meals = fieldsOf(data.meals)
  const saved = listOf(meals.slots, readSlot)
  const slots = version < 2 ? upgradeMeals(saved) : saved
  const settings = fieldsOf(data.settings)
  const defaults = startingSettings()

  return {
    routine: {
      since: fresh.since,
      workouts,
      week: Array.isArray(routine.week) && routine.week.length === 7 ? routine.week.map(known) : fresh.week.map(known),
      unassigned: Array.isArray(routine.unassigned) ? listOf(routine.unassigned, readPlanned) : fresh.unassigned,
      moves: byDate(routine.moves, known),
      past: byDate(routine.past, (day): PlannedDay => {
        const fields = fieldsOf(day)
        return { name: text(fields.name, 'Rest'), kind: oneOf(fields.kind, ['rest', ...kinds] as const, 'rest') }
      }),
    },
    training: {
      live: liveSession && {
        session: liveSession,
        position: Math.min(number(live.position, 0), Math.max(liveSession.exercises.length - 1, 0)),
        rest: typeof rest.endsAt === 'number' ? { endsAt: rest.endsAt, total: number(rest.total, 60, 1, 3600) } : null,
      },
      history: listOf(training.history, readSession).sort((a, b) => a.startedAt - b.startedAt),
    },
    body: listOf(data.body, readWeighIn).sort((a, b) => a.date.localeCompare(b.date)),
    meals: slots.length ? { diet: oneOf(meals.diet, diets, 'nonveg'), slots } : startingMeals(),
    days: byDate(data.days, readDay),
    notes: listOf(data.notes, readNote).sort((a, b) => a.at - b.at),
    checks: listOf(data.checks, readCheck).sort((a, b) => a.at - b.at),
    settings: {
      welcomed: flag(settings.welcomed),
      name: text(settings.name),
      sex: settings.sex === 'male' || settings.sex === 'female' ? settings.sex : null,
      born: numberOrNull(settings.born, 2100),
      height: numberOrNull(settings.height, 260),
      activity: oneOf(settings.activity, activities, defaults.activity),
      target: number(settings.target, defaults.target, 20, 300),
      waterGoal: number(settings.waterGoal, defaults.waterGoal, 250, 10_000),
      restAuto: flag(settings.restAuto, defaults.restAuto),
      restSound: flag(settings.restSound, defaults.restSound),
      restVibrate: flag(settings.restVibrate, defaults.restVibrate),
      keepAwake: flag(settings.keepAwake, defaults.keepAwake),
      lastBackup: numberOrNull(settings.lastBackup, Number.MAX_SAFE_INTEGER),
    },
  }
}

/* -------------------------------------------------------------------------- */
/* This browser                                                               */
/* -------------------------------------------------------------------------- */

export const pack = (data: AppData): string => JSON.stringify({ app: 'MYFIT', version: VERSION, savedAt: Date.now(), data } satisfies Envelope)

export interface Loaded {
  data: AppData | undefined
  /** The saved data could not be read. A copy was put aside. */
  damaged: boolean
}

export function load(storage: Storage = localStorage): Loaded {
  let saved: string | null = null
  try {
    saved = storage.getItem(STORAGE_KEY)
    if (!saved) return { data: undefined, damaged: false }
    const envelope: unknown = JSON.parse(saved)
    if (!isObject(envelope) || !isObject(envelope.data)) throw new Error('Not MYFIT data')
    return { data: readData(envelope.data, number(envelope.version, 1)), damaged: false }
  } catch {
    try {
      if (saved) storage.setItem(`${STORAGE_KEY}-damaged`, saved)
    } catch {
      /* no room for a copy */
    }
    return { data: undefined, damaged: Boolean(saved) }
  }
}

/* -------------------------------------------------------------------------- */
/* Backup files                                                               */
/* -------------------------------------------------------------------------- */

export const NOT_A_BACKUP = 'This file is not a MY FIT backup. Choose the file that MY FIT saved.'

/** Reads the data in a backup file. Throws an Error with a message for the person using the app. */
export function readBackup(file: string): AppData {
  let envelope: unknown
  try {
    envelope = JSON.parse(file)
  } catch {
    throw new Error(NOT_A_BACKUP)
  }
  if (!isObject(envelope) || envelope.app !== 'MYFIT' || !isObject(envelope.data)) throw new Error(NOT_A_BACKUP)
  if (number(envelope.version, 0) > VERSION) throw new Error('This backup comes from a newer version of MY FIT. Reload the app to update it, then try again.')
  return readData(envelope.data, number(envelope.version, 1))
}

const joined = <T>(mine: T[], theirs: T[], key: (item: T) => string): T[] => [...new Map([...theirs, ...mine].map((item) => [key(item), item])).values()]

/**
 * Brings a backup into the app. The routine, meal plan and settings come from the backup. Everything
 * that was recorded is combined, so restoring never loses a workout, weigh-in, meal or note.
 */
export function restoreBackup(mine: AppData, backup: AppData): AppData {
  const days = { ...backup.days }
  for (const [date, day] of Object.entries(mine.days)) {
    const other = backup.days[date]
    days[date] = other ? { eaten: { ...other.eaten, ...day.eaten }, extras: joined(day.extras, other.extras, ({ id }) => id), water: Math.max(day.water, other.water), gym: day.gym || other.gym } : day
  }
  return {
    ...backup,
    routine: {
      ...backup.routine,
      past: { ...backup.routine.past, ...mine.routine.past },
      since: mine.routine.since < backup.routine.since ? mine.routine.since : backup.routine.since,
    },
    training: {
      live: mine.training.live ?? backup.training.live,
      history: joined(mine.training.history, backup.training.history, ({ id }) => id).sort((a, b) => a.startedAt - b.startedAt),
    },
    body: joined(mine.body, backup.body, ({ date }) => date).sort((a, b) => a.date.localeCompare(b.date)),
    days,
    notes: joined(mine.notes, backup.notes, ({ id }) => id).sort((a, b) => a.at - b.at),
    checks: joined(mine.checks, backup.checks, ({ id }) => id).sort((a, b) => a.at - b.at),
    settings: { ...backup.settings, welcomed: true, lastBackup: mine.settings.lastBackup ?? backup.settings.lastBackup },
  }
}
