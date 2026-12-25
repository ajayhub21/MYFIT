import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { planForDiet, startingMeals } from '../data/meals'
import { startingRoutine } from '../data/routine'
import { type DateKey, toKey, weekdayOf } from '../lib/dates'
import type { DayLog, Diet, EatenMeal, ExtraMeal, FormCheck, LoggedExercise, LoggedSet, MealOption, MealPlan, MealSlot, Note, PlannedDay, PlannedExercise, Routine, Session, SetKind, Settings, Training, WeighIn, Workout } from './types'

/** Where an exercise lives: a workout id, or `null` for the unassigned tray. */
export type Place = string | null

const shelf = (routine: Routine, place: Place): PlannedExercise[] | undefined =>
  place === null ? routine.unassigned : routine.workouts.find((workout) => workout.id === place)?.exercises

function takeOut(routine: Routine, id: string): PlannedExercise | undefined {
  for (const list of [routine.unassigned, ...routine.workouts.map((workout) => workout.exercises)]) {
    const at = list.findIndex((exercise) => exercise.id === id)
    if (at >= 0) return list.splice(at, 1)[0]
  }
  return undefined
}

export const routineSlice = createSlice({
  name: 'routine',
  initialState: (): Routine => startingRoutine(toKey(new Date())),
  reducers: {
    addExercise(state, { payload }: PayloadAction<{ place: Place; exercise: PlannedExercise; at?: number }>) {
      const list = shelf(state, payload.place)
      list?.splice(payload.at ?? list.length, 0, payload.exercise)
    },
    editExercise(state, { payload }: PayloadAction<{ id: string; changes: Partial<Omit<PlannedExercise, 'id'>> }>) {
      for (const list of [state.unassigned, ...state.workouts.map((workout) => workout.exercises)]) {
        const exercise = list.find(({ id }) => id === payload.id)
        if (exercise) Object.assign(exercise, payload.changes)
      }
    },
    removeExercise(state, { payload }: PayloadAction<string>) {
      takeOut(state, payload)
    },
    /** Reorders within a workout, or moves to another one. `at` counts without the exercise itself. */
    moveExercise(state, { payload }: PayloadAction<{ id: string; to: Place; at?: number }>) {
      const list = shelf(state, payload.to)
      const exercise = list && takeOut(state, payload.id)
      if (list && exercise) list.splice(payload.at ?? list.length, 0, exercise)
    },
    addWorkout(state, { payload }: PayloadAction<Workout>) {
      state.workouts.push(payload)
    },
    editWorkout(state, { payload }: PayloadAction<{ id: string; changes: Partial<Pick<Workout, 'name' | 'kind' | 'notes'>> }>) {
      const workout = state.workouts.find(({ id }) => id === payload.id)
      if (workout) Object.assign(workout, payload.changes)
    },
    /** Days that used it become rest days. Completed workouts are kept in the history. */
    removeWorkout(state, { payload }: PayloadAction<string>) {
      state.workouts = state.workouts.filter(({ id }) => id !== payload)
      state.week = state.week.map((id) => (id === payload ? null : id))
      for (const [date, id] of Object.entries(state.moves)) if (id === payload) state.moves[date] = null
    },
    assignDay(state, { payload }: PayloadAction<{ weekday: number; workout: string | null }>) {
      state.week[payload.weekday] = payload.workout
    },
    /** One-off changes to the calendar. */
    planDates(state, { payload }: PayloadAction<Record<DateKey, string | null>>) {
      for (const [date, id] of Object.entries(payload)) {
        // Back to what the week says anyway: nothing to remember.
        if (state.week[weekdayOf(date)] === id) delete state.moves[date]
        else state.moves[date] = id
      }
    },
    /** Writes down what was planned on days that have passed. */
    closeDays(state, { payload }: PayloadAction<Record<DateKey, PlannedDay>>) {
      for (const [date, day] of Object.entries(payload)) {
        state.past[date] ??= day
        delete state.moves[date]
      }
    },
    /** Undo: puts the plan back the way it was. */
    restoreRoutine: (_, { payload }: PayloadAction<Routine>) => payload,
  },
})

export const roundLoad = (weight: number): number => (weight < 10 ? Math.max(1, Math.round(weight)) : Math.round(weight / 2.5) * 2.5)
const lighter = (weight: number | null) => weight && roundLoad(weight * 0.75)

const emptySet = (kind: SetKind, like?: LoggedSet): LoggedSet => ({ kind, weight: like?.weight ?? null, amount: like?.amount ?? null, done: false })

const inOrder = (a: { startedAt: number }, b: { startedAt: number }) => a.startedAt - b.startedAt

export const trainingSlice = createSlice({
  name: 'training',
  initialState: (): Training => ({ live: null, history: [] }),
  reducers: {
    startSession(state, { payload }: PayloadAction<Session>) {
      state.live = { session: payload, position: 0, rest: null }
    },
    goTo(state, { payload }: PayloadAction<number>) {
      if (state.live) state.live.position = Math.min(Math.max(payload, 0), state.live.session.exercises.length - 1)
    },
    /** Adds an exercise to this workout only. The routine stays as it is. */
    insertExercise(state, { payload }: PayloadAction<LoggedExercise>) {
      if (!state.live) return
      const { session } = state.live
      session.exercises.push(payload)
      session.planned += payload.sets.length
      state.live.position = session.exercises.length - 1
    },
    editSet(state, { payload }: PayloadAction<{ exercise: string; set: number; changes: Partial<LoggedSet> }>) {
      const sets = state.live?.session.exercises.find(({ id }) => id === payload.exercise)?.sets
      const set = sets?.[payload.set]
      if (!sets || !set) return
      const later = sets.slice(payload.set + 1).filter(({ done }) => !done)
      // A new weight carries on to the sets that would have used the old one.
      if (payload.changes.weight !== undefined && !set.done) {
        for (const next of later) if (next.kind === set.kind && next.weight === set.weight) next.weight = payload.changes.weight
      }
      Object.assign(set, payload.changes)
      // A drop set without a weight starts a quarter lighter.
      if (payload.changes.done && later[0]?.kind === 'drop' && later[0].weight === null) later[0].weight = lighter(set.weight)
    },
    addSet(state, { payload }: PayloadAction<{ exercise: string; kind: SetKind }>) {
      const exercise = state.live?.session.exercises.find(({ id }) => id === payload.exercise)
      if (!exercise) return
      const { sets } = exercise
      const { kind } = payload
      // Warm-ups go before the working sets, everything else at the end.
      const at = kind === 'warmup' ? sets.filter((set) => set.kind === 'warmup').length : sets.length
      const like = kind === 'warmup' ? undefined : sets.at(-1)
      sets.splice(at, 0, { ...emptySet(kind, like), ...(kind === 'drop' && like && { weight: lighter(like.weight) }) })
    },
    removeSet(state, { payload }: PayloadAction<{ exercise: string; set: number }>) {
      state.live?.session.exercises.find(({ id }) => id === payload.exercise)?.sets.splice(payload.set, 1)
    },
    noteExercise(state, { payload }: PayloadAction<{ exercise: string; note: string }>) {
      const exercise = state.live?.session.exercises.find(({ id }) => id === payload.exercise)
      if (exercise) exercise.note = payload.note
    },
    rest(state, { payload }: PayloadAction<{ endsAt: number; total: number } | null>) {
      if (state.live) state.live.rest = payload
    },
    /** Moves the live workout into the history, keeping only what was really done. */
    finishSession(state, { payload }: PayloadAction<{ endedAt: number; note: string }>) {
      if (!state.live) return
      const { session } = state.live
      state.history.push({
        ...session,
        ...payload,
        exercises: session.exercises.map((exercise) => ({ ...exercise, sets: exercise.sets.filter((set) => set.done) })),
      })
      state.history.sort(inOrder)
      state.live = null
    },
    discardSession(state) {
      state.live = null
    },
    /** Correcting or restoring a completed workout. */
    saveSession(state, { payload }: PayloadAction<Session>) {
      state.history = [...state.history.filter(({ id }) => id !== payload.id), payload].sort(inOrder)
    },
    removeSession(state, { payload }: PayloadAction<string>) {
      state.history = state.history.filter(({ id }) => id !== payload)
    },
  },
})

export const bodySlice = createSlice({
  name: 'body',
  initialState: (): WeighIn[] => [],
  reducers: {
    /** One weight per day: logging again replaces it. */
    weighIn: (state, { payload }: PayloadAction<WeighIn>) =>
      [...state.filter(({ date }) => date !== payload.date), payload].sort((a, b) => a.date.localeCompare(b.date)),
    removeWeighIn: (state, { payload }: PayloadAction<DateKey>) => state.filter(({ date }) => date !== payload),
  },
})

export const emptyDay = (): DayLog => ({ eaten: {}, extras: [], water: 0, gym: false })

export const daysSlice = createSlice({
  name: 'days',
  initialState: (): Record<DateKey, DayLog> => ({}),
  reducers: {
    tickMeal(state, { payload }: PayloadAction<{ date: DateKey; slot: string; meal: EatenMeal | null }>) {
      const day = (state[payload.date] ??= emptyDay())
      if (payload.meal) day.eaten[payload.slot] = payload.meal
      else delete day.eaten[payload.slot]
    },
    addExtra(state, { payload }: PayloadAction<{ date: DateKey; meal: ExtraMeal }>) {
      ;(state[payload.date] ??= emptyDay()).extras.push(payload.meal)
    },
    removeExtra(state, { payload }: PayloadAction<{ date: DateKey; id: string }>) {
      const day = state[payload.date]
      if (day) day.extras = day.extras.filter(({ id }) => id !== payload.id)
    },
    drink(state, { payload }: PayloadAction<{ date: DateKey; ml: number }>) {
      const day = (state[payload.date] ??= emptyDay())
      day.water = Math.max(0, day.water + payload.ml)
    },
    markGym(state, { payload }: PayloadAction<{ date: DateKey; gym: boolean }>) {
      ;(state[payload.date] ??= emptyDay()).gym = payload.gym
    },
  },
})

export const mealsSlice = createSlice({
  name: 'meals',
  initialState: startingMeals,
  reducers: {
    chooseDiet: (state, { payload }: PayloadAction<Diet>) => planForDiet(state, payload),
    chooseMeal(state, { payload }: PayloadAction<{ slot: string; option: string }>) {
      const slot = state.slots.find(({ id }) => id === payload.slot)
      if (slot) slot.chosen = payload.option
    },
    editSlot(state, { payload }: PayloadAction<{ slot: string; changes: Partial<Pick<MealSlot, 'name' | 'time'>> }>) {
      const slot = state.slots.find(({ id }) => id === payload.slot)
      if (slot) Object.assign(slot, payload.changes)
    },
    /** Adds the meal, or replaces the one with the same id. */
    saveMeal(state, { payload }: PayloadAction<{ slot: string; option: MealOption }>) {
      const slot = state.slots.find(({ id }) => id === payload.slot)
      if (!slot) return
      const option = { ...payload.option, own: true }
      const at = slot.options.findIndex(({ id }) => id === option.id)
      if (at >= 0) slot.options[at] = option
      else slot.options.push(option)
    },
    removeMeal(state, { payload }: PayloadAction<{ slot: string; option: string }>) {
      const slot = state.slots.find(({ id }) => id === payload.slot)
      if (!slot || slot.options.length < 2) return
      slot.options = slot.options.filter(({ id }) => id !== payload.option)
      if (slot.chosen === payload.option) slot.chosen = slot.options[0].id
    },
    restoreMeals: (_, { payload }: PayloadAction<MealPlan>) => payload,
  },
})

export const notesSlice = createSlice({
  name: 'notes',
  initialState: (): Note[] => [],
  reducers: {
    saveNote: (state, { payload }: PayloadAction<Note>) => [...state.filter(({ id }) => id !== payload.id), payload].sort((a, b) => a.at - b.at),
    removeNote: (state, { payload }: PayloadAction<string>) => state.filter(({ id }) => id !== payload),
  },
})

export const checksSlice = createSlice({
  name: 'checks',
  initialState: (): FormCheck[] => [],
  reducers: {
    saveCheck: (state, { payload }: PayloadAction<FormCheck>) => [...state.filter(({ id }) => id !== payload.id), payload].sort((a, b) => a.at - b.at),
    removeCheck: (state, { payload }: PayloadAction<string>) => state.filter(({ id }) => id !== payload),
  },
})

export const startingSettings = (): Settings => ({
  welcomed: false,
  name: '',
  sex: null,
  born: null,
  height: null,
  activity: 'sitting',
  target: 65,
  waterGoal: 3000,
  restAuto: true,
  restSound: true,
  restVibrate: true,
  keepAwake: true,
  lastBackup: null,
})

export const settingsSlice = createSlice({
  name: 'settings',
  initialState: startingSettings,
  reducers: {
    change: (state, { payload }: PayloadAction<Partial<Settings>>) => ({ ...state, ...payload }),
  },
})
