import { Quaternion, Vector3 } from 'three'
import type { Demo } from '../scene/demo'
import { BODY, mix, v } from '../scene/poses'
import { type ArmAim, DEG, type HandPose, type Pose, type Side, SIDES } from '../scene/rig'
import type { Tempo } from '../scene/tempo'

/**
 * Development and tests only: the demonstrations done wrong, one common mistake at a time. The
 * camera check has to notice each of them.
 */
export interface Mistake {
  name: string
  /** The rule that has to notice it. */
  rule: string
  /** Changes how far the lift goes. */
  lift?: (k: number) => number
  /** The right arm does only this share of the lift. */
  lag?: number
  pose?: (pose: Pose, k: number) => Pose
  tempo?: Partial<Tempo>
}

const X = new Vector3(1, 0, 0)
const isAim = (hand: HandPose): hand is ArmAim => 'upper' in hand
const eachHand = (pose: Pose, change: (hand: HandPose, s: 1 | -1, side: Side) => HandPose): Pose => ({
  ...pose,
  hands: Object.fromEntries(SIDES.map((side) => [side, change(pose.hands[side], side === 'L' ? 1 : -1, side)])) as Record<Side, HandPose>,
})
const turned = (direction: Vector3, degrees: number) => direction.clone().applyQuaternion(new Quaternion().setFromAxisAngle(X, degrees * DEG))

/** Tips the upper body by extra degrees and takes the hands along. */
function tip(pose: Pose, degrees: number): Pose {
  const bend = (pose.pelvis.bend ?? 0) * DEG
  const chest = v(0, Math.cos(bend), Math.sin(bend)).multiplyScalar(BODY.shoulder.up)
  const shift = turned(chest, degrees).sub(chest)
  return { ...eachHand(pose, (hand) => (isAim(hand) ? hand : { ...hand, at: hand.at.clone().add(shift) })), pelvis: { ...pose.pelvis, bend: (pose.pelvis.bend ?? 0) + degrees } }
}

/** Swings whole arms forward (positive) or back around the shoulders. */
const swingArms = (pose: Pose, degrees: number): Pose => eachHand(pose, (hand) => (isAim(hand) ? { ...hand, upper: turned(hand.upper, -degrees), lower: turned(hand.lower, -degrees) } : hand))

/** Bends the elbows by extra degrees, in the plane they already bend in. */
const bendElbows = (pose: Pose, degrees: number): Pose =>
  eachHand(pose, (hand) => {
    if (!isAim(hand)) return hand
    const axis = hand.upper.clone().cross(hand.lower).normalize()
    return { ...hand, lower: hand.lower.clone().applyQuaternion(new Quaternion().setFromAxisAngle(axis, degrees * DEG)) }
  })

const moveHands = (pose: Pose, by: (s: 1 | -1) => Vector3): Pose => eachHand(pose, (hand, s) => (isAim(hand) ? hand : { ...hand, at: hand.at.clone().add(by(s)) }))
const towards = (direction: Vector3, to: Vector3, share: number) => direction.clone().normalize().lerp(to, share).normalize()

const early = (rule: string, share = 0.55): Mistake => ({ name: 'stops early', rule, lift: (k) => k * share })
const late = (rule: string, from = 0.42): Mistake => ({ name: 'does not go all the way back', rule, lift: (k) => mix(from, 1, k) })
const rock = (degrees: number): Mistake => ({ name: 'swings the body', rule: 'body', pose: (pose, k) => tip(pose, degrees * k) })
const drop = (phase: 'out' | 'back'): Mistake => ({ name: 'drops the weight', rule: 'pace', tempo: { [phase]: 0.55 } })

const bench: Mistake[] = [
  early('depth'),
  late('top', 0.35),
  { name: 'lifts the hips', rule: 'hips', pose: (pose, k) => ({ ...pose, hips: pose.hips.clone().add(v(0, 0.13 * k, 0)), pelvis: { bend: (pose.pelvis.bend ?? 0) - 17 * k } }) },
  drop('out'),
]
const pushdown = (reach: boolean): Mistake[] => [
  early('straight', 0.65),
  late('high', 0.45),
  { name: 'elbows travel', rule: 'still', pose: (pose, k) => swingArms(pose, 38 * (1 - k)) },
  ...(reach ? [] : [rock(16)]),
  drop('back'),
]
const curl: Mistake[] = [
  early('top', 0.6),
  late('straight', 0.35),
  { name: 'elbow swings forward', rule: 'still', pose: (pose, k) => swingArms(pose, 38 * k) },
  rock(-15),
  drop('back'),
]
const raise: Mistake[] = [
  early('height', 0.6),
  { name: 'goes too high', rule: 'high', lift: (k) => k * 1.45 },
  { name: 'bends the elbows', rule: 'elbows', pose: (pose) => bendElbows(pose, 50) },
  drop('back'),
]
const highHands: Mistake = { name: 'hands above elbows', rule: 'hands', pose: (pose, k) => eachHand(pose, (hand) => (isAim(hand) ? { ...hand, lower: towards(hand.lower, v(0, 1, 0), 0.5 * k) } : hand)) }

export const mistakes: Readonly<Record<string, readonly Mistake[]>> = {
  'machine-chest-fly': [early('squeeze', 0.55), { name: 'bends the elbows', rule: 'elbows', pose: (pose, k) => bendElbows(pose, 45 * (1 - k)) }, drop('back')],
  'flat-barbell-bench-press': bench,
  'decline-barbell-press': bench,
  'incline-dumbbell-press': [early('depth'), late('top', 0.4), { name: 'wrists outside the elbows', rule: 'forearms', pose: (pose, k) => moveHands(pose, (s) => v(s * 0.22 * k, -0.05 * k, 0)) }, drop('out')],
  'incline-dumbbell-fly': [early('depth', 0.6), { name: 'goes too deep', rule: 'deep', lift: (k) => k * 1.32 }, { name: 'turns it into a press', rule: 'elbows', pose: (pose, k) => bendElbows(pose, 50 * k) }, drop('out')],
  'dumbbell-pullover': [
    early('depth', 0.55),
    {
      name: 'bends the elbows',
      rule: 'elbows',
      pose: (pose, k) => eachHand(pose, (hand) => (isAim(hand) ? hand : { ...hand, at: hand.at.clone().lerp(pose.hips.clone().add(v(hand.at.x, BODY.shoulder.front, -BODY.shoulder.up)), 0.3 * k) })),
    },
    drop('out'),
  ],
  'rope-overhead-triceps-extension': [early('straight', 0.6), late('fold', 0.5), { name: 'elbows travel', rule: 'still', pose: (pose, k) => swingArms(pose, -38 * (1 - k)) }, drop('back')],
  'dumbbell-triceps-kickback': [early('straight', 0.6), { name: 'elbow hangs low', rule: 'level', pose: (pose) => eachHand(pose, (hand, _, side) => (isAim(hand) && side === 'L' ? { ...hand, upper: turned(hand.upper, -48), lower: turned(hand.lower, -48) } : hand)) }, drop('back')],
  'rope-triceps-pushdown': pushdown(false),
  'close-grip-bar-pushdown': pushdown(false),
  'single-arm-cable-pushdown': pushdown(false),
  'front-lat-pulldown': [early('depth', 0.6), late('stretch', 0.4), { name: 'pulls one side lower', rule: 'even', pose: (pose, k) => moveHands(pose, (s) => v(0, s < 0 ? 0.2 * k : 0, 0)) }, drop('back')],
  'close-grip-lat-pulldown': [early('depth', 0.6), late('stretch', 0.4), { name: 'leans far back', rule: 'lean', pose: (pose, k) => tip(pose, -34 * k) }, drop('back')],
  'seated-cable-row': [early('pull', 0.5), late('stretch', 0.4), rock(-34), drop('back')],
  'straight-arm-cable-pulldown': [early('depth', 0.6), late('high', 0.4), { name: 'bends the elbows', rule: 'elbows', pose: (pose, k) => bendElbows(pose, 48 * k) }, rock(-22), drop('back')],
  'bent-over-barbell-row': [early('pull', 0.45), late('stretch', 0.45), { name: 'stands too upright', rule: 'bent', pose: (pose) => tip({ ...pose, hips: pose.hips.clone().add(v(0, 0.03, 0.12)) }, -42) }, rock(-24), drop('back')],
  'single-arm-cable-row': [early('pull', 0.5), late('stretch', 0.4), rock(-18), drop('back')],
  'single-arm-dumbbell-curl': curl,
  'hammer-curl': curl,
  'rope-cable-curl': curl,
  'single-arm-cable-curl': curl,
  'preacher-curl': [early('top', 0.6), late('straight', 0.35), { name: 'elbows leave the pad', rule: 'still', pose: (pose, k) => swingArms(pose, 28 * k) }, drop('back')],
  'barbell-squat': [
    early('depth', 0.6),
    { name: 'knees fall inwards', rule: 'knees', pose: (pose, k) => ({ ...pose, feet: { L: { ...pose.feet.L, knee: v(mix(0.34, -0.62, k), 0, 1) }, R: { ...pose.feet.R, knee: v(mix(-0.34, 0.62, k), 0, 1) } } }) },
    { name: 'folds forward', rule: 'chest', pose: (pose, k) => tip({ ...pose, hips: pose.hips.clone().add(v(0, 0, -0.1 * k)) }, 34 * k) },
    drop('out'),
  ],
  'leg-press': [early('depth', 0.5), late('top', 0.55), drop('out')],
  'leg-extension': [early('straight', 0.6), late('low', 0.42), rock(-15), drop('back')],
  'lying-leg-curl': [
    early('curl', 0.5),
    late('straight', 0.42),
    { name: 'lifts the hips', rule: 'hips', pose: (pose, k) => ({ ...pose, hips: pose.hips.clone().add(v(0, 0.13 * k, 0.02 * k)), pelvis: { bend: (pose.pelvis.bend ?? 0) + 15 * k } }) },
    drop('back'),
  ],
  lunges: [early('depth', 0.66), { name: 'leans forward', rule: 'upright', pose: (pose, k) => tip(pose, 34 * k) }],
  'overhead-shoulder-press': [early('straight', 0.6), late('depth', 0.45), { name: 'wrists outside the elbows', rule: 'forearms', pose: (pose, k) => moveHands(pose, (s) => v(s * 0.22 * (1 - k), -0.05 * (1 - k), 0)) }, drop('back')],
  'dumbbell-lateral-raise': [...raise, highHands, { name: 'one arm lags', rule: 'even', lag: 0.6 }],
  'rear-delt-raise': [...raise, { name: 'one arm lags', rule: 'even', lag: 0.6 }, { name: 'stands too upright', rule: 'bent', pose: (pose) => ({ ...pose, pelvis: { bend: 34 }, hips: pose.hips.clone().add(v(0, 0.04, 0.12)) }) }],
  'single-arm-cable-lateral-raise': [...raise, highHands, { name: 'leans away', rule: 'body', pose: (pose, k) => ({ ...pose, pelvis: { ...pose.pelvis, lean: -16 * k } }) }],
  'rope-face-pull': [early('pull', 0.5), { name: 'elbows drop', rule: 'level', pose: (pose, k) => eachHand(pose, (hand) => (isAim(hand) ? { ...hand, upper: towards(hand.upper, v(0, -1, 0), 0.52 * k) } : hand)) }, late('stretch', 0.5), rock(-20)],
}

/** The demonstration with one thing done wrong. */
export function spoil(demo: Demo, { lift = (k) => k, lag = 1, pose: change = (pose) => pose, tempo }: Mistake): Demo {
  return {
    ...demo,
    tempo: { ...demo.tempo, ...tempo },
    build() {
      const scenery = demo.build()
      return {
        ...scenery,
        pose(k, repetition) {
          const slow = lag < 1 ? scenery.pose(k * lag, repetition).hands.R : null
          const pose = scenery.pose(lift(k), repetition)
          return change(slow ? { ...pose, hands: { ...pose.hands, R: slow } } : pose, k)
        },
      }
    },
  }
}
