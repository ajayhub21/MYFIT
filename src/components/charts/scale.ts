import { addDays, type DateKey, daysBetween } from '../../lib/dates'

/** Round steps (1, 2, 2.5, 5, 10 …) that cover a range with about `count` lines. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (max <= min) return [min]
  const rough = (max - min) / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((candidate) => candidate >= rough * 0.999)!
  const first = Math.floor(min / step + 1e-9)
  const last = Math.ceil(max / step - 1e-9)
  return Array.from({ length: last - first + 1 }, (_, i) => Math.round((first + i) * step * 1000) / 1000)
}

/** Lowest and highest value to show, with some air around flat lines. */
export function valueRange(values: readonly number[], smallest = 2): [number, number] {
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const spread = Math.max(high - low, smallest)
  const middle = (low + high) / 2
  return [Math.max(0, Math.min(low - spread * 0.12, middle - spread / 2)), Math.max(high + spread * 0.12, middle + spread / 2)]
}

/** A few evenly spaced dates from the first to the last. */
export function dateTicks(from: DateKey, to: DateKey, count: number): DateKey[] {
  const days = daysBetween(from, to)
  if (days <= 0) return [from]
  const steps = Math.min(count - 1, days)
  return Array.from({ length: steps + 1 }, (_, i) => addDays(from, Math.round((days * i) / steps)))
}
