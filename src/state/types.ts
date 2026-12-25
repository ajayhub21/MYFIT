import type { DateKey } from '../lib/dates'

export type Unit = 'reps' | 'seconds' | 'minutes'
export type SetKind = 'warmup' | 'work' | 'drop'

/** One exercise in the routine. */
export interface PlannedExercise {
  id: string
  name: string
  /** The 3D demonstration to show, from src/data/exercises.ts. */
  demo: string | null
  /** Heading it belongs to, such as Chest. */
  group: string
  sets: number
  min: number
  max: number
  unit: Unit
  /** Each arm or leg in turn. */
  perSide: boolean
  /** Target weight in kilograms, or null until one is chosen. */
  weight: number | null
  /** A separate target for each working set. */
  weights: (number | null)[] | null
  warmups: number
  drops: number
  /** Seconds of rest after a set. */
  rest: number
  notes: string
  dropNotes: string
  /** What still has to be identified. The name is unconfirmed while this is set. */
  question: string | null
  /** Demonstrations that might be the right one. */
  candidates: string[]
}

export type WorkoutKind = 'training' | 'recovery'

export interface Workout {
  id: string
  name: string
  kind: WorkoutKind
  exercises: PlannedExercise[]
  notes: string
}

export interface PlannedDay {
  name: string
  kind: WorkoutKind | 'rest'
}

export interface Routine {
  workouts: Workout[]
  /** Workout id for each weekday, Monday first. null is a rest day. */
  week: (string | null)[]
  /** Exercises that do not belong to a day yet. */
  unassigned: PlannedExercise[]
  /** One-off changes: this date has this workout instead of the usual one. */
  moves: Record<DateKey, string | null>
  /** What was planned on days gone by, so that editing the routine never rewrites the past. */
  past: Record<DateKey, PlannedDay>
  /** First day the app was used. */
  since: DateKey
}

export interface LoggedSet {
  kind: SetKind
  weight: number | null
  /** Reps, or seconds or minutes for timed work. */
  amount: number | null
  done: boolean
}

/** A copy of the planned exercise as it was on the day, with what was actually lifted. */
export interface LoggedExercise {
  id: string
  plannedId: string | null
  name: string
  demo: string | null
  group: string
  unit: Unit
  perSide: boolean
  min: number
  max: number
  rest: number
  /** Notes from the routine. */
  notes: string
  dropNotes: string
  /** Written during this workout. */
  note: string
  sets: LoggedSet[]
}

export interface Session {
  id: string
  date: DateKey
  workoutId: string | null
  name: string
  kind: WorkoutKind
  startedAt: number
  /** null while the workout is still running. */
  endedAt: number | null
  /** Sets that were planned, to show how much was completed. */
  planned: number
  exercises: LoggedExercise[]
  note: string
}

export interface RestTimer {
  endsAt: number
  /** Full length in seconds. */
  total: number
}

export interface Training {
  live: { session: Session; position: number; rest: RestTimer | null } | null
  /** Completed workouts, oldest first. Changing the routine never touches these. */
  history: Session[]
}

export interface WeighIn {
  date: DateKey
  kg: number
}

export type Diet = 'veg' | 'egg' | 'nonveg'

export interface MealOption {
  id: string
  title: string
  items: string
  diet: Diet
  kcal: number
  protein: number
  /** Rough cost in rupees. */
  cost: number
  /** Written or changed by hand. Fitting the plan to a goal leaves it alone. */
  own?: boolean
}

export interface MealSlot {
  id: string
  name: string
  /** HH:MM */
  time: string
  optional: boolean
  options: MealOption[]
  /** The option planned for a normal day. */
  chosen: string
}

export interface MealPlan {
  diet: Diet
  slots: MealSlot[]
}

export interface EatenMeal {
  title: string
  kcal: number
  protein: number
  cost: number
}

/** How much of a food from the food table: 2 cups of sambar. */
export interface Portion {
  food: string
  unit: string
  amount: number
}

export interface ExtraMeal extends EatenMeal {
  id: string
  /** Missing when it was typed in by hand. */
  portion?: Portion
}

export interface DayLog {
  /** Ticked meals by slot id, copied from the plan as it was that day. */
  eaten: Record<string, EatenMeal>
  extras: ExtraMeal[]
  /** Millilitres. */
  water: number
  /** Marked by hand as a gym day, without a logged workout. */
  gym: boolean
}

export type NoteTopic = 'workout' | 'food' | 'general'

export interface Note {
  id: string
  date: DateKey
  at: number
  topic: NoteTopic
  text: string
}

/** One thing the camera check measured in a filmed set. */
export interface FormFinding {
  /** Rule id from src/form/rules.ts. */
  rule: string
  good: boolean
  /** What was seen, in words. */
  detail: string
  /** The moment in the video that shows it best, in seconds. */
  at?: number
}

/** Result of filming a set. The video itself stays in the media store on this device. */
export interface FormCheck {
  id: string
  date: DateKey
  at: number
  /** Exercise library id. */
  demo: string
  name: string
  reps: number
  findings: FormFinding[]
  /** Whether the video was kept. */
  video: boolean
}

export type Sex = 'male' | 'female'
/** What most of the day looks like, apart from the gym. */
export type Activity = 'sitting' | 'moving' | 'heavy'

export interface Settings {
  /** The first-time setup is done, or was skipped. */
  welcomed: boolean
  name: string
  sex: Sex | null
  /** Year of birth. */
  born: number | null
  /** Centimetres. */
  height: number | null
  activity: Activity
  /** Body weight goal in kilograms. */
  target: number
  waterGoal: number
  restAuto: boolean
  restSound: boolean
  restVibrate: boolean
  keepAwake: boolean
  lastBackup: number | null
}

export interface AppData {
  routine: Routine
  training: Training
  body: WeighIn[]
  meals: MealPlan
  days: Record<DateKey, DayLog>
  notes: Note[]
  checks: FormCheck[]
  settings: Settings
}
