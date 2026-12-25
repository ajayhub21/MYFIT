import type { Movement } from '../demo'
import { mat, treadmill } from '../equipment'
import { aim, both, hinge, mix, stand, turnTo, v } from '../poses'
import type { FootPose } from '../rig'

const wave = (turns: number) => Math.cos(turns * Math.PI * 2)
const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (t: number) => Math.min(Math.max(t, 0), 1)

const DECK = 0.15
/** Share of the stride with the foot on the belt, and how far the belt carries it. */
const STANCE = 0.62
const REACH = { front: 0.36, back: -0.2852 }

const walking: Movement = {
  id: 'walking',
  cycle: 1.12,
  view: { turn: 58, tilt: 9 },
  build() {
    const machine = treadmill(DECK)
    // The belt must run a whole number of gaps per stride, or the loop would jump.
    const travel = machine.gap * 4
    const foot = (s: number, turns: number): FootPose => {
      const phase = ((turns % 1) + 1) % 1
      const side = v(s * 0.09, 0, 0)
      const toes = v(s * 0.08, 0, 1)
      if (phase < STANCE) {
        const t = phase / STANCE
        const strike = 1 - clamp(phase / 0.09)
        return {
          at: side.setZ(REACH.front - travel * phase).setY(DECK + 0.012 * strike),
          toe: toes.setY(0.24 * strike),
          knee: v(s * 0.05, 0, 1),
          heel: 36 * smooth(clamp((t - 0.6) / 0.4)),
        }
      }
      const t = (phase - STANCE) / (1 - STANCE)
      return {
        at: side.setZ(mix(REACH.back, REACH.front, smooth(t))).setY(DECK + Math.sin(t * Math.PI) * 0.075 + 0.012 * t),
        toe: toes.setY(0.24 * smooth(clamp((t - 0.45) / 0.55))),
        knee: v(s * 0.05, 0.4, 1),
        heel: 36 * (1 - smooth(clamp(t / 0.7))),
      }
    }
    return {
      props: [machine.root],
      pose(k) {
        machine.run(travel * k)
        const swing = (s: number) => wave(k + (s > 0 ? 0.5 : 0))
        return {
          hips: v(0.014 * wave(k - 0.3), DECK + 0.918 - 0.013 * wave(2 * k), 0.02),
          pelvis: { bend: 4, turn: -5 * wave(k) },
          spine: { turn: 11 * wave(k) },
          head: { bend: -3, turn: -6 * wave(k) },
          hands: both((s) => ({ upper: aim(s, 2 + 24 * swing(s), 0.12), lower: aim(s, 34 + 32 * swing(s), -0.06), palm: v(-s, 0, 0), grip: 0.45 })),
          feet: { L: foot(1, k), R: foot(-1, k + 0.5) },
        }
      },
      frame: () => [v(0, DECK + 1.1, 0.85), v(0, 0, -0.78)],
    }
  },
}

const HOLD = { out: 2.2, squeeze: 1.2, back: 2.2, rest: 0.4 }

const forwardFold: Movement = {
  id: 'standing-forward-fold',
  view: { turn: 76, tilt: 8 },
  tempo: HOLD,
  build: () => ({
    props: [mat()],
    pose(k) {
      // Hinge at the hips first, then let the back and head hang.
      const bend = mix(1, 86, k)
      return {
        ...hinge(bend, { height: mix(0.934, 0.905, k), back: 0.13 * k, neck: 0, apart: 0.12 }),
        spine: { bend: 46 * k },
        head: { bend: 16 * k },
        hands: both((s) => ({ upper: turnTo(aim(s, 0, 0.12), aim(s, 6, -0.12), k), lower: turnTo(aim(s, 9, 0.02), aim(s, 16, -0.16), k), palm: v(-s, 0, -0.4 * k), grip: 0.15 })),
      }
    },
  }),
}

const sideReach: Movement = {
  id: 'standing-side-reach',
  sides: 2,
  view: { turn: 8, tilt: 6 },
  tempo: HOLD,
  build: () => ({
    props: [mat()],
    pose(k, repetition) {
      const to = repetition === 0 ? 1 : -1
      const lean = 24 * k * to
      const tip = (Math.PI / 180) * lean * 1.5
      const up = v(Math.sin(tip), Math.cos(tip), 0.02)
      return {
        hips: v(-0.05 * k * to, 0.932, 0),
        pelvis: { lean: lean * 0.25 },
        spine: { lean: lean * 0.95 },
        head: { lean: lean * 0.2 },
        // Hands clasped overhead, long through both sides.
        hands: both((s) => ({ upper: up.clone().add(v(s * 0.1, 0, 0.02)), lower: up.clone().add(v(-s * 0.46, 0, 0.12)), palm: v(-s, 0, 0.35), grip: 0.55 })),
        feet: stand(0.17, 0.07, 9),
      }
    },
  }),
}

export const recovery: Movement[] = [walking, forwardFold, sideReach]
