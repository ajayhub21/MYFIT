/** One repetition, as indexes into the samples. */
export interface Rep {
  /** Leaves the start position. */
  from: number
  /** Furthest from the start position. */
  peak: number
  /** Back at the start position, at its furthest point there. */
  to: number
}

const at = (sorted: readonly number[], share: number) => sorted[Math.round((sorted.length - 1) * share)]

/** Removes single wild samples, then averages each value with its neighbours. */
export function smooth(values: readonly number[]): number[] {
  const last = values.length - 1
  const calm = values.map((value, i) => (i === 0 || i === last ? value : [values[i - 1], value, values[i + 1]].sort((a, b) => a - b)[1]))
  return calm.map((value, i) => (calm[Math.max(i - 1, 0)] + 2 * value + calm[Math.min(i + 1, last)]) / 4)
}

/**
 * Finds repetitions in a movement that rises from the start position to the end position and falls
 * back. It learns the person's own range first, so half repetitions are found as well. `least` is
 * the smallest movement that counts.
 */
export function findReps(values: readonly number[], times: readonly number[], least: number): Rep[] {
  if (values.length < 5) return []
  const sorted = [...values].sort((a, b) => a - b)
  const [low, high] = [at(sorted, 0.08), at(sorted, 0.92)]
  if (high - low < least) return []
  const progress = values.map((value) => (value - low) / (high - low))

  const reps: Rep[] = []
  let left = -1
  let peak = -1
  for (let i = 1; i < progress.length; i++) {
    if (peak < 0) {
      // Waiting for the movement to pass the middle.
      if (progress[i] < 0.35) left = i
      else if (progress[i] > 0.65 && left >= 0) peak = i
      continue
    }
    if (progress[i] > progress[peak]) peak = i
    if (progress[i] < 0.35) {
      reps.push({ from: left, peak, to: i })
      left = i
      peak = -1
    }
  }

  // The start position is where the movement turns round, not where it crosses a line.
  return reps
    .map((rep, i) => {
      const until = reps[i + 1]?.from ?? progress.length - 1
      let to = rep.to
      for (let j = rep.to; j <= until && times[j] <= times[rep.to] + 1.5; j++) if (progress[j] < progress[to]) to = j
      return { ...rep, to }
    })
    .filter(({ from, to }) => times[to] - times[from] > 0.7)
}

/** Seconds the movement takes to come back from the end position to the start, or to go out. */
export function phaseSeconds(values: readonly number[], times: readonly number[], rep: Rep, phase: 'out' | 'back'): number {
  const [a, b] = phase === 'out' ? [rep.from, rep.peak] : [rep.peak, rep.to]
  const [first, last] = [values[a], values[b]]
  if (first === last) return 0
  const share = (i: number) => (values[i] - first) / (last - first)
  // Between 10% and 90% of the way, because nobody can say when a turning point begins or ends.
  const cross = (level: number) => {
    for (let i = a + 1; i <= b; i++) {
      if (share(i) >= level) return times[i - 1] + ((level - share(i - 1)) / (share(i) - share(i - 1) || 1)) * (times[i] - times[i - 1])
    }
    return times[b]
  }
  // A smooth movement spends about half of its time on that stretch, a steady one 80%.
  return (cross(0.9) - cross(0.1)) / 0.65
}
