import type { DateKey } from '../lib/dates'
import { newId } from '../lib/format'
import { roundLoad } from './slices'
import type { LoggedExercise, LoggedSet, PlannedExercise, Session, Workout } from './types'

/** An exercise is recognised by its place in the routine, or by name across different days. */
interface Known {
  plannedId: string | null
  name: string
}

export const simple = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const same = (logged: LoggedExercise, known: Known) => (known.plannedId !== null && logged.plannedId === known.plannedId) || simple(logged.name) === simple(known.name)

export interface Performance {
  session: Session
  exercise: LoggedExercise
}

/** Every time an exercise was done, oldest first. */
export const performances = (history: readonly Session[], known: Known): Performance[] =>
  history.flatMap((session) =>
    session.exercises.filter((exercise) => exercise.sets.length > 0 && same(exercise, known)).map((exercise) => ({ session, exercise })),
  )

export const workingSets = (exercise: LoggedExercise): LoggedSet[] => exercise.sets.filter((set) => set.kind === 'work')

/** Estimated one-rep maximum (Epley), to compare sets with different weights and reps. */
export const estimatedMax = ({ weight, amount }: LoggedSet): number => (weight && amount ? weight * (1 + Math.min(amount, 15) / 30) : 0)

export function bestSet(exercise: LoggedExercise): LoggedSet | null {
  if (exercise.unit !== 'reps') return null
  const sets = exercise.sets.filter((set) => set.kind !== 'warmup' && set.weight && set.amount)
  return sets.length ? sets.reduce((best, set) => (estimatedMax(set) > estimatedMax(best) ? set : best)) : null
}

/** Weight times reps over the sets that count. */
export const volumeOf = (exercises: readonly LoggedExercise[]): number =>
  exercises.reduce(
    (total, exercise) =>
      exercise.unit === 'reps' ? total + exercise.sets.filter((set) => set.done && set.kind !== 'warmup').reduce((sum, set) => sum + (set.weight ?? 0) * (set.amount ?? 0) * (exercise.perSide ? 2 : 1), 0) : total,
    0,
  )

export const doneSets = (session: Session): number => session.exercises.reduce((sum, { sets }) => sum + sets.filter((set) => set.done).length, 0)

/** Exercises whose best set beats everything before this workout. The first time does not count. */
export function newBests(session: Session, history: readonly Session[]): { exercise: LoggedExercise; set: LoggedSet }[] {
  const before = history.filter(({ id, startedAt }) => id !== session.id && startedAt < session.startedAt)
  return session.exercises.flatMap((exercise) => {
    const set = bestSet({ ...exercise, sets: exercise.sets.filter(({ done }) => done) })
    const earlier = performances(before, exercise).map(({ exercise: old }) => bestSet(old)).filter((old) => old !== null)
    return set && earlier.length && earlier.every((old) => estimatedMax(set) > estimatedMax(old)) ? [{ exercise, set }] : []
  })
}

/** Smallest useful jump: small dumbbells go up in single kilos, bars and machines in 2.5. */
export const weightStep = (weight: number | null): number => (weight !== null && weight < 10 ? 1 : 2.5)

/** When every working set reached the top of the rep range last time, it is time for more weight. */
export function readyFor(planned: Pick<PlannedExercise, 'max' | 'unit' | 'sets'>, last: Performance | undefined): number | null {
  if (!last || planned.unit !== 'reps') return null
  const sets = workingSets(last.exercise)
  const weight = sets[0]?.weight
  if (!weight || sets.length < planned.sets) return null
  return sets.every((set) => (set.weight ?? 0) >= weight && (set.amount ?? 0) >= planned.max) ? weight + weightStep(weight) : null
}

function planSets(exercise: PlannedExercise, last: Performance | undefined): LoggedSet[] {
  const before = last ? workingSets(last.exercise) : []
  const work = Array.from({ length: exercise.sets }, (_, i): LoggedSet => {
    const previous = before[i] ?? before.at(-1)
    const target = exercise.weights?.[i] ?? exercise.weight
    const weight = target ?? previous?.weight ?? null
    // A heavier target starts again from the bottom of the rep range.
    const heavier = target !== null && previous?.weight != null && target > previous.weight
    return { kind: 'work', weight, amount: heavier ? exercise.min : (previous?.amount ?? exercise.min), done: false }
  })
  const [first, final] = [work[0]?.weight ?? null, work.at(-1)?.weight ?? null]
  const warmups = Array.from({ length: exercise.warmups }, (_, i): LoggedSet => ({
    kind: 'warmup',
    weight: first && roundLoad(first * (exercise.warmups > 1 ? 0.4 + (0.3 * i) / (exercise.warmups - 1) : 0.5)),
    amount: exercise.unit === 'reps' ? 10 : exercise.min,
    done: false,
  }))
  const drops = Array.from({ length: exercise.drops }, (_, i): LoggedSet => ({ kind: 'drop', weight: final && roundLoad(final * 0.75 ** (i + 1)), amount: exercise.min, done: false }))
  return [...warmups, ...work, ...drops]
}

export function logExercise(exercise: PlannedExercise, history: readonly Session[]): LoggedExercise {
  const { name, demo, group, unit, perSide, min, max, rest, notes, dropNotes } = exercise
  const last = performances(history, { plannedId: exercise.id, name }).at(-1)
  return { id: newId(), plannedId: exercise.id, name, demo, group, unit, perSide, min, max, rest, notes, dropNotes, note: '', sets: planSets(exercise, last) }
}

/** Starts a workout: a copy of the plan, filled in with the targets and what was lifted last time. */
export function buildSession(workout: Workout, date: DateKey, history: readonly Session[], now: number): Session {
  const exercises = workout.exercises.map((exercise) => logExercise(exercise, history))
  return {
    id: newId(),
    date,
    workoutId: workout.id,
    name: workout.name,
    kind: workout.kind,
    startedAt: now,
    endedAt: null,
    planned: exercises.reduce((sum, { sets }) => sum + sets.length, 0),
    exercises,
    note: '',
  }
}
