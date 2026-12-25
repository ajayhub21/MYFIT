import type { FormFinding } from '../state/types'
import { between, type Body, type BodySide, facing, type JointName, point } from './body'
import type { FilmGuide, FormRule } from './guides'
import { type Frame, heightsOf, sizesOf } from './measure'
import { findReps, phaseSeconds, type Rep, smooth } from './reps'
import type { Sight, Spot } from './tracker'

/** A finding, with the moment in the video that shows it best. */
export interface Finding extends FormFinding {
  at: number
}

export type Problem = 'nobody' | 'hidden' | 'still' | 'view'

export type Verdict =
  | { problem: Problem; /** Where the phone seemed to stand, in degrees around the body. */ view: number | null }
  | { problem: null; reps: number; findings: Finding[]; /** Start and end of the set, in seconds. */ from: number; to: number }

const SIDES: readonly BodySide[] = ['L', 'R']
const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1)
const sorted = (values: readonly number[]) => [...values].sort((a, b) => a - b)
const share = (values: readonly number[], part: number) => sorted(values)[Math.round((values.length - 1) * part)]
const median = (values: readonly number[]) => share(values, 0.5)

/** Steadies every point over time. The tracker trembles a little even when nobody moves. */
function steady(sights: readonly Sight[]): Body[] {
  const count = sights[0].flat.length
  const columns = Array.from({ length: count }, (_, i) => ({
    x: smooth(sights.map(({ flat }) => flat[i].x)),
    y: smooth(sights.map(({ flat }) => flat[i].y)),
  }))
  return sights.map(({ flat }, at) => flat.map((spot, i): Spot => ({ ...spot, x: columns[i].x[at], y: columns[i].y[at] })))
}

const seen = (sights: readonly Sight[], joints: readonly JointName[], side: BodySide) => median(sights.map(({ flat }) => Math.min(...joints.map((joint) => point(flat, joint, side).seen))))

/** One arm or leg through the whole video, with the movement the repetitions are found in. */
interface Track {
  seen: number
  frames: Frame[]
  values: number[]
  /** How far it moves. */
  travel: number
}

/** Follows the arm or leg to judge: the one that moves, and of two that move the one the camera sees best. */
function follow(sights: readonly Sight[], heights: readonly number[], bodies: readonly Body[], guide: FilmGuide): Track {
  const tracks = SIDES.map((side): Track => {
    const sizes = sizesOf(bodies, heights, side)
    const frames = bodies.map((body, i) => ({ at: sights[i].at, body, side, size: sizes[i] }))
    const values = frames.map(guide.signal)
    return { seen: seen(sights, guide.needs, side), frames, values, travel: share(values, 0.92) - share(values, 0.08) }
  })
  const most = Math.max(...tracks.map(({ travel }) => travel))
  return tracks.filter(({ travel }) => travel >= most * 0.6).sort((a, b) => (Math.abs(a.seen - b.seen) > 0.15 ? b.seen - a.seen : b.travel - a.travel))[0]
}

/** Leaves out movements before and after the set, such as walking to the phone. */
function theSet(reps: readonly Rep[], bodies: readonly Body[], heights: readonly number[], values: readonly number[]): Rep[] {
  const spans = reps.map(({ from, to, peak }) => ({
    x: average(bodies.slice(from, to + 1).map((body) => between(body, 'hip').x)),
    height: average(heights.slice(from, to + 1)),
    travel: values[peak] - Math.min(values[from], values[to]),
  }))
  const usual = { x: median(spans.map(({ x }) => x)), height: median(spans.map(({ height }) => height)), travel: median(spans.map(({ travel }) => travel)) }
  const belongs = spans.map(({ x, height, travel }) => Math.abs(x - usual.x) < usual.height * 0.22 && Math.abs(height / usual.height - 1) < 0.3 && travel > usual.travel * 0.45)
  let best: Rep[] = []
  let run: Rep[] = []
  reps.forEach((rep, i) => {
    run = belongs[i] ? [...run, rep] : []
    if (run.length > best.length) best = run
  })
  return best
}

/** What a rule measures in one repetition, and the frame that shows it. */
function read(rule: FormRule, frames: readonly Frame[], values: readonly number[], rep: Rep): { value: number; frame: number } {
  const indexes = Array.from({ length: rep.to - rep.from + 1 }, (_, i) => rep.from + i)
  if (rule.when === 'start' || rule.when === 'end') {
    const turn = rule.when === 'end' ? rep.peak : rep.to
    const other = rule.when === 'end' ? rep.to : rep.peak
    // Everything within a tenth of the turning point counts as the position.
    const near = indexes.filter((i) => Math.abs(values[i] - values[turn]) <= Math.abs(values[other] - values[turn]) * 0.1 && (rule.when === 'end' || i > rep.peak))
    return { value: median(near.map((i) => rule.measure(frames[i]))), frame: turn }
  }
  const measured = indexes.map((i) => rule.measure(frames[i]))
  const [low, high] = [share(measured, 0.04), share(measured, 0.96)]
  const where = (value: number) => rep.from + measured.reduce((best, now, i) => (Math.abs(now - value) < Math.abs(measured[best] - value) ? i : best), 0)
  if (rule.when === 'least') return { value: low, frame: where(low) }
  if (rule.when === 'most') return { value: high, frame: where(high) }
  return { value: high - low, frame: where(high) }
}

const excess = (rule: FormRule, value: number) => Math.max(value - (rule.atMost ?? Infinity), (rule.atLeast ?? -Infinity) - value)

/** "in every rep", "in 3 of 8 reps". */
const howOften = (missed: number, reps: number) => (reps === 1 ? '' : missed === reps ? ' in every rep' : ` in ${missed} of ${reps} reps`)
/** One slip in four is normal. */
const allowed = (reps: number) => Math.floor(reps / 4)

const seconds = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })

function pace(phase: 'out' | 'back', frames: readonly Frame[], values: readonly number[], reps: readonly Rep[]): Finding {
  const times = frames.map(({ at }) => at)
  const each = reps.map((rep) => phaseSeconds(values, times, rep, phase))
  const usual = median(each)
  const quickest = reps[each.indexOf(Math.min(...each))]
  const at = times[phase === 'out' ? quickest.from : quickest.peak]
  const took = seconds.format(usual)
  return usual >= 0.75
    ? { rule: 'pace', good: true, detail: `You lower with control, in about ${took} seconds.`, at }
    : { rule: 'pace', good: false, detail: `You lower quickly, in about ${took} seconds. Take about 2 seconds on the way down.`, at }
}

/** Compares a filmed set with the guide for the exercise. */
export function judge(sights: readonly Sight[], guide: FilmGuide): Verdict {
  if (sights.length < 10) return { problem: 'nobody', view: null }
  const bodies = steady(sights)
  const times = sights.map(({ at }) => at)
  const heights = heightsOf(bodies, times)
  const { frames, values, seen } = follow(sights, heights, bodies, guide)
  const reps = theSet(findReps(values, times, guide.least), bodies, heights, values)
  const during = reps.length ? sights.slice(reps[0].from, reps.at(-1)!.to + 1) : sights
  const view = median(during.map(facing))
  if (Math.abs(view - guide.view) > 45) return { problem: 'view', view }
  if (seen < 0.4) return { problem: 'hidden', view }
  if (!reps.length) return { problem: 'still', view }

  const findings: Finding[] = [...guide.rules].flatMap((rule) => {
    const results = reps.map((rep) => read(rule, frames, values, rep))
    const over = results.map(({ value }) => excess(rule, value))
    const missed = over.filter((amount) => amount > 0).length
    const worst = results[over.indexOf(Math.max(...over))]
    const good = missed <= allowed(reps.length)
    if (good && !rule.good) return []
    return [{ rule: rule.id, good, detail: good ? rule.good! : `${rule.problem}${howOften(missed, reps.length)}. ${rule.advice}`, at: frames[worst.frame].at }]
  })
  if (guide.lowering) findings.push(pace(guide.lowering, frames, values, reps))
  // What to work on comes first.
  findings.sort((a, b) => Number(a.good) - Number(b.good))
  return { problem: null, reps: reps.length, findings, from: times[reps[0].from], to: times[reps.at(-1)!.to] }
}
