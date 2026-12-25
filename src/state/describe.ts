import { formatLoad } from '../lib/format'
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
