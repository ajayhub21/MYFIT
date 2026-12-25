import { formatLoad, plural } from '../lib/format'
import type { Pose } from '../lib/media'
import type { DayRecord, DayStatus } from './plan'
import type { LoggedExercise, LoggedSet, PlannedExercise, Unit } from './types'

export const unitNames: Record<Unit, string> = { reps: 'reps', seconds: 'sec', minutes: 'min' }

/** 8–10 reps, 10 reps, 15–30 min */
export const describeRange = ({ min, max, unit }: Pick<PlannedExercise, 'min' | 'max' | 'unit'>): string => `${min === max ? min : `${min}–${max}`} ${unitNames[unit]}`

/** 3 × 8–10 reps, each side */
export const describePlan = (exercise: Pick<PlannedExercise, 'sets' | 'min' | 'max' | 'unit' | 'perSide'>): string =>
  `${exercise.sets} × ${describeRange(exercise)}${exercise.perSide ? ' each side' : ''}`

export function describeTarget({ weight, weights }: Pick<PlannedExercise, 'weight' | 'weights'>): string | null {
  if (weights?.some((kg) => kg !== null)) return `${weights.map((kg) => kg ?? '–').join(' / ')} kg`
  return weight === null ? null : formatLoad(weight)
}

/** 40 kg × 10, or 12 reps without weight */
export const describeSet = ({ weight, amount }: Pick<LoggedSet, 'weight' | 'amount'>, unit: Unit): string => {
  const count = unit === 'reps' && weight ? `${amount ?? 0}` : `${amount ?? 0} ${unitNames[unit]}`
  return weight ? `${formatLoad(weight)} × ${count}` : count
}

/** All working sets in one line: 40 kg × 10, 10, 9 */
export function describeSets({ sets, unit }: Pick<LoggedExercise, 'sets' | 'unit'>): string {
  const groups: { weight: number | null; amounts: number[] }[] = []
  for (const { weight, amount } of sets.filter(({ kind }) => kind !== 'warmup')) {
    const last = groups.at(-1)
    if (last && last.weight === weight) last.amounts.push(amount ?? 0)
    else groups.push({ weight, amounts: [amount ?? 0] })
  }
  const suffix = (weight: number | null) => (unit === 'reps' && weight ? '' : ` ${unitNames[unit]}`)
  return groups.map(({ weight, amounts }) => `${weight ? `${formatLoad(weight)} × ` : ''}${amounts.join(', ')}${suffix(weight)}`).join('; ')
}

/** "Warm-up", "Set 2", "Drop set", counted per kind. */
export function nameSet(exercise: LoggedExercise, index: number): string {
  const { kind } = exercise.sets[index]
  const count = exercise.sets.filter((set) => set.kind === kind).length
  const number = exercise.sets.slice(0, index + 1).filter((set) => set.kind === kind).length
  if (kind === 'work') return `Set ${number}`
  return `${kind === 'warmup' ? 'Warm-up' : 'Drop set'}${count > 1 ? ` ${number}` : ''}`
}

export const statusNames: Record<DayStatus, string> = {
  trained: 'Gym day',
  recovered: 'Recovery done',
  missed: 'Missed',
  planned: 'Planned',
  optional: 'Optional recovery',
  rest: 'Rest',
  blank: '',
}

/** What a day was or will be, in words. */
export function describeDay({ status, plan, sessions }: DayRecord): string {
  if (sessions.length) return `${sessions.map(({ name }) => name).join(' and ')}, done`
  if (status === 'trained') return 'Gym day'
  if (status === 'missed') return `${plan.name}, missed`
  if (status === 'planned') return `${plan.name}, planned`
  if (status === 'optional') return `${plan.name}, optional`
  return statusNames[status] || 'No record'
}

export const toWorkOn = (findings: readonly { good: boolean }[]): string => {
  const count = findings.filter(({ good }) => !good).length
  return count ? `${plural(count, 'thing')} to work on` : 'all good'
}

export const poses: { value: Pose; label: string }[] = [
  { value: 'front', label: 'Front' },
  { value: 'side', label: 'Side' },
  { value: 'back', label: 'Back' },
]
