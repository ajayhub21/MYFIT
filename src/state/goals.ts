import { addDays, type DateKey } from '../lib/dates'
import type { Activity, Settings, Sex } from './types'

/**
 * What to eat a day, by the method of the Indian Council of Medical Research (ICMR-NIN 2020): what
 * the body uses at rest, times how much it moves. At rest is the FAO/WHO/UNU 2004 equation, less
 * 10% for adults, because it is too high for Indians.
 */
const atRest: Record<Sex, readonly (readonly [untilAge: number, perKg: number, plus: number])[]> = {
  male: [
    [18, 17.686, 658.2],
    [30, 15.057, 692.2],
    [60, 11.472, 873.1],
    [Infinity, 11.711, 587.7],
  ],
  female: [
    [18, 13.384, 692.6],
    [30, 14.818, 486.6],
    [60, 8.126, 845.6],
    [Infinity, 9.082, 658.5],
  ],
}
/** 1.4 for a day of sitting to 1.8 for physical work. */
const movement: Record<Activity, number> = { sitting: 1.4, moving: 1.6, heavy: 1.8 }
/** Five workouts a week on top. */
const GYM = 0.1

/** A kilogram of body weight is worth about 7,700 kcal, so this gains about 0.3 kg a week. */
const EXTRA_TO_GAIN = 350
const LESS_TO_LOSE = -400
const KCAL_PER_KG = 7700
/** Grams per kilogram of body weight. More than about 1.6 to 2.2 does not build more muscle. */
const PROTEIN = 1.8

const age = (born: number, today: DateKey) => Number(today.slice(0, 4)) - born

export function energyUse(sex: Sex, years: number, kg: number, level: number): number {
  const [, perKg, plus] = atRest[sex].find(([until]) => years < until)!
  return (perKg * kg + plus) * (years < 18 ? 1 : 0.9) * level
}

export interface Goal {
  kcal: number
  protein: number
  /** Kilocalories above or below what the body uses. */
  extra: number
  /** Expected change in kilograms a week. */
  perWeek: number
}

/** null while something is missing. */
export function dailyGoal({ sex, born, activity, target }: Pick<Settings, 'sex' | 'born' | 'activity' | 'target'>, kg: number | null | undefined, today: DateKey): Goal | null {
  if (!sex || !born || !kg) return null
  const extra = target - kg > 0.4 ? EXTRA_TO_GAIN : target - kg < -0.4 ? LESS_TO_LOSE : 0
  const kcal = energyUse(sex, age(born, today), kg, movement[activity] + GYM) + extra
  return { kcal: Math.round(kcal / 50) * 50, protein: Math.ceil((kg * PROTEIN) / 5) * 5, extra, perWeek: (extra * 7) / KCAL_PER_KG }
}

/** When the target would be reached by eating to the goal. */
export function expectedDay(kg: number, target: number, { perWeek }: Goal, today: DateKey): DateKey | null {
  const weeks = (target - kg) / perWeek
  return perWeek && weeks > 0 && weeks < 260 ? addDays(today, Math.round(weeks * 7)) : null
}

/** The weights that count as healthy at a height: a BMI of 18.5 to 22.9, as advised for Asian adults. */
export const healthyWeights = (cm: number): [from: number, to: number] => [Math.ceil(18.5 * (cm / 100) ** 2), Math.floor(22.9 * (cm / 100) ** 2)]
