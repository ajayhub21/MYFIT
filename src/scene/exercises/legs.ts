import type { Movement } from '../demo'
import { barbell, flatBench, inclineBench, kneeLever, legPress as legPressMachine, materials, rod, weightStack } from '../equipment'
import { aim, BODY, both, legTo, mix, overhand, recline, stand, v } from '../poses'
import { DEG, SOLE } from '../rig'
import { dumbbells } from './shared'

const squat: Movement = {
  id: 'barbell-squat',
  view: { turn: 48, tilt: 8 },
  tempo: { out: 1.9, squeeze: 0.25, back: 1.5 },
  build() {
    const bar = barbell({ radius: 0.21, pairs: 2 })
    return {
      props: [bar],
      pose(k) {
        const bend = mix(5, 40, k)
        const [sin, cos] = [Math.sin(bend * DEG), Math.cos(bend * DEG)]
        const up = v(0, cos, sin)
        const front = v(0, -sin, cos)
        // The bar lies across the upper back and travels straight up and down over the middle of the feet.
        const onBack = up.clone().multiplyScalar(0.512).addScaledVector(front, -0.098)
        const hips = v(0, mix(0.934, 0.455, k), 0.066 - onBack.z)
        const at = hips.clone().add(onBack)
        bar.position.copy(at)
        return {
          hips,
          pelvis: { bend },
          head: { bend: -bend * 0.5 },
          shoulders: { up: 3, forward: -8 },
          hands: both((s) => ({
            ...overhand(s, at.clone().add(v(s * 0.4, 0, 0)), front.clone().addScaledVector(up, 0.25), front.clone().multiplyScalar(-0.45).addScaledVector(up, -1).add(v(s * 0.15, 0, 0))),
            radius: 0.014,
          })),
          feet: stand(0.2, 0.07, 20),
        }
      },
    }
  },
}

const legPress: Movement = {
  id: 'leg-press',
  view: { turn: 66, tilt: 12 },
  tempo: { out: 1.8, squeeze: 0.25, back: 1.5 },
  build() {
    const [slope, seat, back] = [45, 0.36, 36]
    const body = recline(back, seat)
    const machine = legPressMachine({ slope, top: seat, hinge: 0, back })
    const { along, face } = machine
    const ankle = body.hips.clone().add(v(0, Math.sin(43 * DEG), Math.cos(43 * DEG)).multiplyScalar(0.852))
    const start = ankle.addScaledVector(along, BODY.ankle.up + SOLE).addScaledVector(face, BODY.ankle.back)
    return {
      props: [machine.root],
      pose(k) {
        const at = start.clone().addScaledVector(along, -0.4 * k)
        machine.move(at.clone().addScaledVector(face, -0.05))
        return {
          hips: body.hips,
          pelvis: { bend: body.bend },
          head: { bend: 8 },
          hands: both((s) => ({ at: v(s * 0.28, seat + 0.1, 0.09), thumb: v(0, 1, 0), palm: v(-s, 0, 0), elbow: v(s * 0.5, -0.4, -1) })),
          feet: both((s) => ({ at: at.clone().add(v(s * 0.14, 0, 0)), toe: face.clone().add(v(s * 0.14, 0, 0)), up: along.clone().negate(), knee: v(s * 0.22, 1, -0.6) })),
        }
      },
      frame: () => [start.clone().addScaledVector(along, 0.32), v(0.36, 0, 0.9)],
    }
  },
}

/** Knee machines: the thigh stays put and the shin swings a roller around the knee. */
const legExtension: Movement = {
  id: 'leg-extension',
  view: { turn: 56, tilt: 10 },
  tempo: { out: 1.3, squeeze: 0.5, back: 1.8 },
  build() {
    const seat = 0.56
    const body = recline(78, seat)
    const thigh = v(0, -0.02, 1).normalize()
    const knee = body.hips.clone().addScaledVector(thigh, BODY.thigh)
    const lever = kneeLever(knee)
    const tower = weightStack(v(0, 0, -0.62))
    const handles = [-1, 1].map((s) => rod(v(s * 0.16, seat - 0.02, 0.05), v(s * 0.35, seat - 0.02, 0.05), 0.0155, materials.rubber))
    return {
      props: [inclineBench({ angle: 78, top: seat, seat: 0.41, back: 0.72, width: 0.36 }), lever.root, tower.root, ...handles],
      pose(k) {
        const shin = aim(1, mix(-10, 82, k))
        const front = v(0, -shin.z, 0).setZ(-shin.y)
        lever.move(knee.clone().addScaledVector(shin, 0.355).addScaledVector(front, 0.1))
        tower.lift(k * 0.3)
        return {
          hips: body.hips,
          pelvis: { bend: body.bend },
          head: { bend: 6 },
          hands: both((s) => ({ ...overhand(s, v(s * 0.27, seat - 0.02, 0.05), v(0, -0.2, -1), v(s * 0.5, 0, -1)), radius: 0.0155 })),
          feet: both((s) => legTo(body.hips.clone().add(v(s * BODY.hip, 0, 0)), thigh.clone().add(v(s * 0.04, 0, 0)), shin, -8)),
        }
      },
    }
  },
}

const legCurl: Movement = {
  id: 'lying-leg-curl',
  view: { turn: 112, tilt: 18 },
  tempo: { out: 1.4, squeeze: 0.45, back: 1.8 },
  build() {
    const bench = 0.53
    const hips = v(0, bench + BODY.frontDepth, 0)
    const thigh = v(0, -0.05, -1).normalize()
    const knee = hips.clone().addScaledVector(thigh, BODY.thigh)
    const lever = kneeLever(knee)
    const tower = weightStack(v(0, 0, 1.12), 1.2)
    const grips = v(0.21, bench - 0.13, 0.66)
    const handles = [-1, 1].map((s) => rod(v(0, grips.y, grips.z), v(s * 0.3, grips.y, grips.z), 0.0155, materials.rubber))
    return {
      props: [flatBench({ top: bench, from: -0.35, to: 0.5, width: 0.38 }), rod(v(0, bench - 0.12, 0.4), v(0, grips.y, grips.z), 0.022), lever.root, tower.root, ...handles],
      pose(k) {
        const shin = aim(1, -90 - mix(6, 112, k))
        const heel = v(0, shin.z, 0).setZ(shin.y)
        lever.move(knee.clone().addScaledVector(shin, 0.37).addScaledVector(heel, -0.098))
        tower.lift(k * 0.3)
        return {
          hips,
          pelvis: { bend: 90 },
          spine: { bend: -4 },
          head: { bend: -16 },
          hands: both((s) => ({ ...overhand(s, v(s * grips.x, grips.y, grips.z), v(0, -0.9, -0.45), v(s, -0.25, -0.2)), radius: 0.0155 })),
          feet: both((s) => legTo(hips.clone().add(v(s * BODY.hip, 0, 0)), thigh.clone().add(v(s * 0.03, 0, 0)), shin, 0)),
        }
      },
    }
  },
}

const lunges: Movement = {
  id: 'lunges',
  sides: 2,
  view: { turn: 62, tilt: 8 },
  tempo: { out: 1.7, squeeze: 0.25, back: 1.5, rest: 0.3 },
  build() {
    const weights = dumbbells(0.05)
    const [from, to] = [-0.38, 0.45]
    return {
      ...weights,
      pose(k, repetition) {
        // Step out first, then sink straight down between the feet.
        const step = Math.min(k / 0.6, 1)
        const glide = step * step * (3 - 2 * step)
        const drop = Math.max((k - 0.25) / 0.75, 0)
        const sink = drop * drop * (3 - 2 * drop)
        const lead = repetition === 0 ? 1 : -1
        return {
          hips: v(0, mix(0.932, 0.5, sink), from + mix(-0.07, 0.4, glide * 0.75 + sink * 0.25)),
          pelvis: { bend: mix(2, 6, k) },
          head: { bend: -3 },
          hands: both((s) => ({ upper: aim(s, -2, 0.12), lower: aim(s, 7, 0.04), palm: v(-s, 0, 0) })),
          feet: both((s) =>
            s === lead
              ? { at: v(s * 0.11, Math.sin(step * Math.PI) * 0.09, mix(from, to, glide)), toe: v(s * 0.06, Math.sin(step * Math.PI) * 0.16, 1), knee: v(s * 0.05, 0.3, 1) }
              : { at: v(s * 0.11, 0, from), toe: v(s * 0.06, 0, 1), knee: v(s * 0.05, -0.2, 1), heel: 52 * sink + 6 * glide },
          ),
        }
      },
    }
  },
}

export const legs: Movement[] = [squat, legPress, legExtension, legCurl, lunges]
