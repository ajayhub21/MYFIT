import { beforeEach, describe, expect, it, vi } from 'vitest'
import { planExercise } from '../data/routine'
import { habits } from './meals'
import { consistency, dayRecord, daysToClose, nextWorkout, planFor, swapDates, weekProgress, weightTrend } from './plan'
import { bestSet, buildSession, newBests, performances, readyFor, volumeOf } from './session'
import { bodySlice, daysSlice, mealsSlice, routineSlice, trainingSlice } from './slices'
import { load, pack, readBackup, readData, restoreBackup, STORAGE_KEY } from './storage'
import { createStore, keepSaved, replaceData, type Store } from './store'
import type { AppData } from './types'

const { addExercise, addWorkout, assignDay, closeDays, editExercise, moveExercise, planDates, removeExercise, removeWorkout } = routineSlice.actions
const { startSession, editSet, addSet, finishSession, removeSession } = trainingSlice.actions

// 21 December 2026 is a Monday.
const MONDAY = '2026-12-21'
const noon = (date: string) => new Date(`${date}T12:00:00`).getTime()

function freshStore(since = MONDAY): Store {
  return createStore(readData({ routine: { since } }))
}

/** Trains the planned workout of a date and ticks every set. */
function train(store: Store, date: string, weight = 40, reps = 10) {
  const { routine, training } = store.getState()
  const session = buildSession(planFor(routine, date).workout!, date, training.history, noon(date))
  store.dispatch(startSession(session))
  for (const exercise of session.exercises) exercise.sets.forEach((_, set) => store.dispatch(editSet({ exercise: exercise.id, set, changes: { weight, amount: reps, done: true } })))
  store.dispatch(finishSession({ endedAt: noon(date) + 3_600_000, note: '' }))
  return session.id
}

beforeEach(() => localStorage.clear())

describe('the routine', () => {
  it('adds, edits, reorders, moves and removes exercises', () => {
    const store = freshStore()
    const names = (id: string) => store.getState().routine.workouts.find((workout) => workout.id === id)!.exercises.map(({ name }) => name)

    store.dispatch(addExercise({ place: 'mon', exercise: planExercise('new', 'decline-barbell-press') }))
    expect(names('mon').at(-1)).toBe('Decline Barbell Press')
    store.dispatch(moveExercise({ id: 'new', to: 'mon', at: 0 }))
    expect(names('mon')[0]).toBe('Decline Barbell Press')
    store.dispatch(moveExercise({ id: 'new', to: 'wed' }))
    expect(names('mon')).not.toContain('Decline Barbell Press')
    expect(names('wed').at(-1)).toBe('Decline Barbell Press')
    store.dispatch(editExercise({ id: 'new', changes: { name: 'Decline Press', sets: 4, weight: 30 } }))
    expect(store.getState().routine.workouts[2].exercises.at(-1)).toMatchObject({ name: 'Decline Press', sets: 4, weight: 30 })
    store.dispatch(removeExercise('new'))
    expect(names('wed')).toHaveLength(5)
  })

  it('gives the unassigned exercise a day once it is identified', () => {
    const store = freshStore()
    store.dispatch(editExercise({ id: 'unassigned-1', changes: { name: 'Single-Arm Cable Curl', demo: 'single-arm-cable-curl', question: null } }))
    store.dispatch(moveExercise({ id: 'unassigned-1', to: 'tue' }))
    expect(store.getState().routine.unassigned).toEqual([])
    expect(store.getState().routine.workouts[1].exercises.at(-1)).toMatchObject({ name: 'Single-Arm Cable Curl', question: null })
  })

  it('moves a workout to another date and back', () => {
    const store = freshStore()
    const plan = (date: string) => planFor(store.getState().routine, date).name
    const [friday, sunday] = ['2026-12-25', '2026-12-27']
    store.dispatch(planDates(swapDates(store.getState().routine, friday, sunday)))
    expect([plan(friday), plan(sunday)]).toEqual(['Rest', 'Upper Body Combination'])
    // The weekly routine itself has not changed.
    expect(plan('2027-01-01')).toBe('Upper Body Combination')
    store.dispatch(planDates(swapDates(store.getState().routine, friday, sunday)))
    expect([plan(friday), plan(sunday)]).toEqual(['Upper Body Combination', 'Rest'])
    expect(store.getState().routine.moves).toEqual({})
  })

  it('turns days into rest days when their workout is deleted', () => {
    const store = freshStore()
    store.dispatch(planDates({ '2026-12-27': 'wed' }))
    store.dispatch(removeWorkout('wed'))
    expect(planFor(store.getState().routine, '2026-12-30').kind).toBe('rest')
    expect(planFor(store.getState().routine, '2026-12-27').kind).toBe('rest')
  })

  it('finds the next workout past the weekend', () => {
    expect(nextWorkout(freshStore().getState().routine, '2026-12-25')).toMatchObject({ date: '2026-12-28', plan: { name: 'Chest & Triceps' } })
  })

  it('never rewrites what was planned on days gone by', () => {
    const store = freshStore()
    const today = '2026-12-24'
    store.dispatch(closeDays(daysToClose(store.getState().routine, today)))
    store.dispatch(addWorkout({ id: 'new', name: 'Swimming', kind: 'training', notes: '', exercises: [] }))
    store.dispatch(assignDay({ weekday: 0, workout: 'new' }))
    expect(planFor(store.getState().routine, MONDAY).name).toBe('Chest & Triceps')
    expect(planFor(store.getState().routine, '2026-12-28').name).toBe('Swimming')
  })
})

describe('completed workouts', () => {
  it('survive every change to the routine', () => {
    const store = freshStore()
    train(store, MONDAY)
    const before = structuredClone(store.getState().training.history)
    store.dispatch(editExercise({ id: 'mon-1', changes: { name: 'Something else', sets: 1, weight: 5 } }))
    store.dispatch(removeExercise('mon-2'))
    store.dispatch(moveExercise({ id: 'mon-3', to: 'thu' }))
    store.dispatch(removeWorkout('mon'))
    expect(store.getState().training.history).toEqual(before)
    expect(before[0].exercises).toHaveLength(7)
  })

  it('keep only the sets that were done', () => {
    const store = freshStore()
    const session = buildSession(planFor(store.getState().routine, MONDAY).workout!, MONDAY, [], noon(MONDAY))
    const [first] = session.exercises
    store.dispatch(startSession(session))
    store.dispatch(editSet({ exercise: first.id, set: 0, changes: { weight: 40, amount: 9, done: true } }))
    store.dispatch(finishSession({ endedAt: noon(MONDAY) + 1, note: 'Short on time' }))
    const { live, history } = store.getState().training
    expect(live).toBeNull()
    expect(history[0].exercises[0].sets).toEqual([{ kind: 'work', weight: 40, amount: 9, done: true }])
    expect(history[0].exercises.slice(1).every(({ sets }) => sets.length === 0)).toBe(true)
    expect(history[0]).toMatchObject({ planned: 17, note: 'Short on time' })
  })

  it('fill in last time, and suggest more weight after full sets', () => {
    const store = freshStore()
    train(store, MONDAY, 40, 10)
    const { routine, training } = store.getState()
    const bench = routine.workouts[0].exercises[0]
    const next = buildSession(routine.workouts[0], '2026-12-28', training.history, noon('2026-12-28'))
    expect(next.exercises[0].sets[0]).toMatchObject({ weight: 40, amount: 10, done: false })
    const last = performances(training.history, { plannedId: bench.id, name: bench.name }).at(-1)
    expect(readyFor(bench, last)).toBe(42.5)
    // 10 reps is not the top of the 8 to 12 range.
    expect(readyFor(routine.workouts[0].exercises[1], performances(training.history, { plannedId: 'mon-2', name: '' }).at(-1))).toBeNull()
  })

  it('start again at the bottom of the rep range when the target goes up', () => {
    const store = freshStore()
    train(store, MONDAY, 40, 10)
    store.dispatch(editExercise({ id: 'mon-1', changes: { weight: 42.5, warmups: 2, drops: 1 } }))
    const { routine, training } = store.getState()
    const { sets } = buildSession(routine.workouts[0], '2026-12-28', training.history, noon('2026-12-28')).exercises[0]
    expect(sets.map(({ kind, weight, amount }) => [kind, weight, amount])).toEqual([
      ['warmup', 17.5, 10],
      ['warmup', 30, 10],
      ['work', 42.5, 8],
      ['work', 42.5, 8],
      ['work', 42.5, 8],
      ['drop', 32.5, 8],
    ])
  })

  it('recognise the same exercise on different days', () => {
    const store = freshStore()
    train(store, '2026-12-22', 12.5, 12)
    train(store, '2026-12-25', 14, 10)
    const { history } = store.getState().training
    expect(performances(history, { plannedId: 'tue-6', name: 'Hammer Curl' }).map(({ session }) => session.date)).toEqual(['2026-12-22', '2026-12-25'])
  })

  it('spot a new best, but not the first time', () => {
    const store = freshStore()
    train(store, MONDAY, 40, 10)
    train(store, '2026-12-28', 42.5, 10)
    const { history } = store.getState().training
    expect(newBests(history[0], history)).toEqual([])
    expect(newBests(history[1], history)).toHaveLength(7)
    expect(bestSet(history[1].exercises[0])).toMatchObject({ weight: 42.5, amount: 10 })
    // Bench press 3 × 10 × 42.5, and both arms count for the kickback.
    expect(volumeOf([history[1].exercises[0]])).toBe(1275)
    expect(volumeOf([history[1].exercises[5]])).toBe(1700)
  })

  it('carry a new weight on to the sets that follow, and take a quarter off for a drop set', () => {
    const store = freshStore()
    const session = buildSession(planFor(store.getState().routine, MONDAY).workout!, MONDAY, [], noon(MONDAY))
    const exercise = session.exercises[0].id
    const weights = () => store.getState().training.live!.session.exercises[0].sets.map(({ weight }) => weight)
    store.dispatch(startSession(session))
    store.dispatch(editSet({ exercise, set: 0, changes: { weight: 40 } }))
    expect(weights()).toEqual([40, 40, 40])
    store.dispatch(editSet({ exercise, set: 0, changes: { done: true } }))
    store.dispatch(editSet({ exercise, set: 1, changes: { weight: 42.5 } }))
    expect(weights()).toEqual([40, 42.5, 42.5])
    store.dispatch(addSet({ exercise, kind: 'drop' }))
    expect(weights()).toEqual([40, 42.5, 42.5, 32.5])
    // Correcting a finished set changes only that set.
    store.dispatch(editSet({ exercise, set: 0, changes: { weight: 37.5 } }))
    expect(weights()).toEqual([37.5, 42.5, 42.5, 32.5])
  })

  it('can be removed when logged by mistake, and warm-ups go before the working sets', () => {
    const store = freshStore()
    const id = train(store, MONDAY)
    store.dispatch(removeSession(id))
    expect(store.getState().training.history).toEqual([])

    const session = buildSession(planFor(store.getState().routine, MONDAY).workout!, MONDAY, [], noon(MONDAY))
    store.dispatch(startSession(session))
    store.dispatch(addSet({ exercise: session.exercises[0].id, kind: 'warmup' }))
    store.dispatch(addSet({ exercise: session.exercises[0].id, kind: 'drop' }))
    expect(store.getState().training.live?.session.exercises[0].sets.map(({ kind }) => kind)).toEqual(['warmup', 'work', 'work', 'work', 'drop'])
  })
})

describe('attendance', () => {
  const status = (store: Store, date: string, today: string) => dayRecord(store.getState(), date, today).status

  it('tells trained, missed, planned and rest days apart', () => {
    const store = freshStore()
    const today = '2026-12-24'
    train(store, MONDAY)
    store.dispatch(daysSlice.actions.markGym({ date: '2026-12-23', gym: true }))
    expect(status(store, '2026-12-20', today)).toBe('blank')
    expect(status(store, MONDAY, today)).toBe('trained')
    expect(status(store, '2026-12-22', today)).toBe('missed')
    expect(status(store, '2026-12-23', today)).toBe('trained')
    expect(status(store, today, today)).toBe('planned')
    expect(status(store, '2026-12-26', today)).toBe('optional')
    expect(status(store, '2026-12-27', today)).toBe('rest')
    expect(weekProgress(store.getState(), today)).toEqual({ planned: 5, done: 2 })
    expect(consistency(store.getState(), today)).toBeCloseTo(2 / 3)
  })

  it('does not call a workout missed when it was done on another day that week', () => {
    const store = freshStore()
    const { routine } = store.getState()
    const session = buildSession(routine.workouts[0], '2026-12-23', [], noon('2026-12-23'))
    session.exercises[0].sets[0].done = true
    store.dispatch(startSession(session))
    store.dispatch(finishSession({ endedAt: noon('2026-12-23') + 1, note: '' }))
    expect(status(store, MONDAY, '2026-12-24')).toBe('rest')
  })

  it('has nothing to say on the first day', () => {
    expect(consistency(freshStore('2026-12-25').getState(), '2026-12-25')).toBeNull()
  })
})

describe('body weight', () => {
  it('keeps one weight per day and finds the weekly change', () => {
    const store = freshStore()
    const log = (date: string, kg: number) => store.dispatch(bodySlice.actions.weighIn({ date, kg }))
    log('2026-12-15', 56.2)
    log('2026-12-01', 55)
    log('2026-12-08', 55.5)
    log('2026-12-15', 56)
    expect(store.getState().body.map(({ kg }) => kg)).toEqual([55, 55.5, 56])
    const trend = weightTrend(store.getState().body, 65)!
    expect(trend).toMatchObject({ latest: 56, left: 9 })
    expect(trend.perWeek).toBeCloseTo(0.5)
    expect(weightTrend([{ date: '2026-12-15', kg: 56 }], 65)?.perWeek).toBeNull()
    expect(weightTrend([], 65)).toBeNull()
  })
})

describe('meals', () => {
  it('switches every meal to the chosen diet and back', () => {
    const store = freshStore()
    const diets = () => store.getState().meals.slots.map((slot) => slot.options.find(({ id }) => id === slot.chosen)!.diet)
    store.dispatch(mealsSlice.actions.chooseDiet('veg'))
    expect(new Set(diets())).toEqual(new Set(['veg']))
    store.dispatch(mealsSlice.actions.chooseDiet('nonveg'))
    expect(diets()).toContain('nonveg')
  })

  it('remembers what is eaten often, recent days first', () => {
    const store = freshStore()
    const idli = (id: string, amount: number) => ({ id, title: 'Idli', kcal: 54 * amount, protein: 2 * amount, cost: 0, portion: { food: 'idli', unit: 'piece', amount } })
    for (const [date, meal] of [
      ['2026-06-01', { id: 'old', title: 'Cake', kcal: 175, protein: 2, cost: 0 }],
      ['2026-12-19', idli('a', 2)],
      ['2026-12-20', { id: 'b', title: 'Amma’s kurma', kcal: 230, protein: 6, cost: 0 }],
      ['2026-12-21', idli('c', 4)],
    ] as const) store.dispatch(daysSlice.actions.addExtra({ date, meal }))
    const found = habits(store.getState().days, MONDAY)
    expect(found.map(({ meal }) => meal.id)).toEqual(['c', 'b'])
    expect(readData(JSON.parse(pack(store.getState())).data).days['2026-12-21'].extras[0]).toEqual(idli('c', 4))
  })

  it('keeps what was eaten as it was, even if the plan changes later', () => {
    const store = freshStore()
    store.dispatch(daysSlice.actions.tickMeal({ date: MONDAY, slot: 'lunch', meal: { title: 'Rice & fish', kcal: 800, protein: 40, cost: 80 } }))
    store.dispatch(mealsSlice.actions.removeMeal({ slot: 'lunch', option: 'lunch-fish' }))
    expect(store.getState().days[MONDAY].eaten.lunch.title).toBe('Rice & fish')
    store.dispatch(daysSlice.actions.drink({ date: MONDAY, ml: 250 }))
    store.dispatch(daysSlice.actions.drink({ date: MONDAY, ml: -500 }))
    expect(store.getState().days[MONDAY].water).toBe(0)
  })
})

describe('saving', () => {
  it('comes back exactly as it was', () => {
    const store = freshStore()
    train(store, MONDAY)
    store.dispatch(bodySlice.actions.weighIn({ date: MONDAY, kg: 55.4 }))
    expect(readData(JSON.parse(pack(store.getState())).data)).toEqual(store.getState())
  })

  it('writes shortly after a change, and at once when the page goes away', () => {
    vi.useFakeTimers()
    const store = freshStore()
    const stop = keepSaved(store)
    const saved = () => load().data?.body
    expect(saved()).toEqual([])
    store.dispatch(bodySlice.actions.weighIn({ date: MONDAY, kg: 55 }))
    expect(saved()).toEqual([])
    vi.advanceTimersByTime(250)
    expect(saved()).toEqual([{ date: MONDAY, kg: 55 }])
    store.dispatch(bodySlice.actions.weighIn({ date: MONDAY, kg: 56 }))
    window.dispatchEvent(new Event('pagehide'))
    expect(saved()).toEqual([{ date: MONDAY, kg: 56 }])
    stop()
    vi.useRealTimers()
  })

  it('says so when storage is full, and recovers', () => {
    vi.useFakeTimers()
    const store = freshStore()
    const states: string[] = []
    const stop = keepSaved(store, (state) => states.push(state))
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    store.dispatch(bodySlice.actions.weighIn({ date: MONDAY, kg: 55 }))
    vi.advanceTimersByTime(250)
    full.mockRestore()
    store.dispatch(bodySlice.actions.weighIn({ date: MONDAY, kg: 55.5 }))
    vi.advanceTimersByTime(250)
    expect(states).toEqual(['ok', 'failed', 'ok'])
    expect(load().data?.body[0].kg).toBe(55.5)
    stop()
    vi.useRealTimers()
  })

  it('brings meals from the first version up to date, but not the ones changed by hand', () => {
    const data = JSON.parse(JSON.stringify(readData({ routine: { since: MONDAY } })))
    const breakfast = data.meals.slots.find((slot: { id: string }) => slot.id === 'breakfast')
    const [idli, , dosa] = breakfast.options
    Object.assign(idli, { kcal: 566, protein: 26 })
    Object.assign(dosa, { kcal: 700 })
    breakfast.options.push({ id: 'mine', title: 'Curd rice', items: '', diet: 'veg', kcal: 400, protein: 9, cost: 15 })
    const options = (from: unknown, version: number) => readData(from, version).meals.slots.find(({ id }) => id === 'breakfast')!.options

    const upgraded = options(data, 1)
    expect(upgraded[0]).toMatchObject({ id: 'breakfast-idli-egg', kcal: 556 })
    expect(upgraded[0].own).toBeUndefined()
    expect(upgraded[2]).toMatchObject({ kcal: 700, own: true })
    expect(upgraded.at(-1)).toMatchObject({ id: 'mine', kcal: 400, own: true })
    expect(options(data, 2)[0].kcal).toBe(566)

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ app: 'MYFIT', version: 1, savedAt: 1, data }))
    expect(load().data!.meals.slots.find(({ id }) => id === 'breakfast')!.options[0].kcal).toBe(556)
  })

  it('puts damaged data aside instead of throwing it away', () => {
    localStorage.setItem(STORAGE_KEY, '{"app":"MYFIT","data":')
    expect(load()).toEqual({ data: undefined, damaged: true })
    expect(localStorage.getItem(`${STORAGE_KEY}-damaged`)).toBe('{"app":"MYFIT","data":')
  })

  it('repairs bad values and keeps the good ones', () => {
    const data = readData({
      body: [{ date: MONDAY, kg: 55 }, { date: 'yesterday', kg: 60 }, { date: MONDAY, kg: -4 }, null],
      routine: { since: MONDAY, week: ['mon', 'gone', null, null, null, null, null], workouts: [{ id: 'mon', name: 'Mine', exercises: [{ name: 'Press', sets: 900, min: 12, max: 4 }, 7] }] },
      training: { history: [{ id: 'a', date: MONDAY, startedAt: 5, exercises: 'none' }, { id: 'b' }] },
      settings: { target: 'heavy' },
    })
    expect(data.body).toEqual([{ date: MONDAY, kg: 55 }])
    expect(data.routine.week).toEqual(['mon', null, null, null, null, null, null])
    expect(data.routine.workouts[0].exercises).toHaveLength(1)
    expect(data.routine.workouts[0].exercises[0]).toMatchObject({ sets: 20, min: 12, max: 12 })
    expect(data.training.history.map(({ id }) => id)).toEqual(['a'])
    expect(data.settings.target).toBe(65)
  })
})

describe('backups', () => {
  it('restore the plan without losing anything recorded since', () => {
    const old = freshStore()
    train(old, MONDAY)
    old.dispatch(editExercise({ id: 'tue-1', changes: { name: 'From the backup' } }))
    old.dispatch(bodySlice.actions.weighIn({ date: MONDAY, kg: 55 }))
    const file = pack(old.getState())

    const now = freshStore()
    train(now, '2026-12-22')
    now.dispatch(bodySlice.actions.weighIn({ date: MONDAY, kg: 55.6 }))
    now.dispatch(daysSlice.actions.drink({ date: MONDAY, ml: 500 }))

    const restored: AppData = restoreBackup(now.getState(), readBackup(file))
    now.dispatch(replaceData(restored))
    const data = now.getState()
    expect(data.training.history.map(({ date }) => date)).toEqual([MONDAY, '2026-12-22'])
    expect(data.routine.workouts[1].exercises[0].name).toBe('From the backup')
    expect(data.body).toEqual([{ date: MONDAY, kg: 55.6 }])
    expect(data.days[MONDAY].water).toBe(500)
  })

  it('refuse other files with a clear message', () => {
    expect(() => readBackup('hello')).toThrow(/not a MY FIT backup/)
    expect(() => readBackup('{"app":"Other","data":{}}')).toThrow(/not a MY FIT backup/)
    expect(() => readBackup('{"app":"MYFIT","version":99,"data":{}}')).toThrow(/newer version/)
  })
})
