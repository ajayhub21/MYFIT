/** Moments of one repetition, in seconds. */
export interface Tempo {
  /** Start position to end position. */
  out: number
  /** Pause at the end position. */
  squeeze: number
  back: number
  /** Pause at the start position. */
  rest: number
}

export const DEFAULT_TEMPO: Tempo = { out: 1.5, squeeze: 0.35, back: 1.7, rest: 0.35 }
export const repSeconds = (t: Tempo) => t.out + t.squeeze + t.back + t.rest

/** Smooth acceleration and braking, the way a controlled lift moves. */
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10)

/** Progress of the lift (0 = start position, 1 = end position) at a time within the repetition. */
export function progress(tempo: Tempo, seconds: number): number {
  let t = seconds % repSeconds(tempo)
  if (t < tempo.rest / 2) return 0
  t -= tempo.rest / 2
  if (t < tempo.out) return ease(t / tempo.out)
  t -= tempo.out
  if (t < tempo.squeeze) return 1
  t -= tempo.squeeze
  if (t < tempo.back) return 1 - ease(t / tempo.back)
  return 0
}
