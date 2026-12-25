import type { Movement } from '../demo'
import { cableMachine, inclineBench } from '../equipment'
import { aim, bent, BODY, both, hinge, mix, mixV, recline, stand, turnTo, v } from '../poses'
import { type ArmReach, DEG } from '../rig'
import { dumbbells, ropeOn, stirrupOn } from './shared'

const press: Movement = {
  id: 'overhead-shoulder-press',
  view: { turn: 34, tilt: 8 },
  tempo: { out: 1.4, squeeze: 0.3, back: 1.8 },
  build() {
    const body = recline(80, 0.46)
    const weights = dumbbells(0.056)
    return {
      props: [inclineBench({ angle: 80, top: 0.46, back: 0.78 }), ...weights.props],
      follow: weights.follow,
      pose: (k) => ({
        hips: body.hips,
        pelvis: { bend: body.bend },
        head: { bend: 6 },
        hands: both<ArmReach>((s) => {
          const shoulder = body.shoulder(s)
          const low = shoulder.clone().addScaledVector(v(s * 0.66, -0.66, 0.36).normalize(), BODY.upperArm).add(v(-s * 0.02, BODY.forearm, 0))
          const at = mixV(low, shoulder.clone().add(v(-s * 0.07, 0.7, 0.04)), k)
          at.x += s * Math.sin(k * Math.PI) * 0.045
          return { at, thumb: v(-s, 0.04, 0.16), palm: v(0, 0, 1), elbow: v(s, -0.6, 0.45), radius: 0.0155 }
        }),
        feet: stand(0.24, 0.5, 14, v(0.3, 0.8, 1)),
      }),
    }
  },
}

/** Direction of an arm raised sideways by `raise` degrees, held `forward` degrees in front of the body. */
const sideways = (s: number, raise: number, forward: number) =>
  v(s * Math.sin(raise * DEG) * Math.cos(forward * DEG), -Math.cos(raise * DEG), Math.sin(raise * DEG) * Math.sin(forward * DEG))

const lateralRaise: Movement = {
  id: 'dumbbell-lateral-raise',
  view: { turn: 18, tilt: 6 },
  tempo: { out: 1.3, squeeze: 0.4, back: 1.8 },
  build() {
    const weights = dumbbells(0.044)
    return {
      ...weights,
      pose: (k) => ({
        ...hinge(5, { back: 0.02 }),
        shoulders: { up: -5 },
        hands: both((s) => ({
          upper: sideways(s, mix(9, 89, k), 12),
          lower: bent(sideways(s, mix(9, 89, k), 12), v(0, -0.12, 1), 20),
          thumb: v(0, mix(0, -0.12, k), 1),
        })),
      }),
    }
  },
}

const rearRaise: Movement = {
  id: 'rear-delt-raise',
  view: { turn: 34, tilt: 26 },
  tempo: { out: 1.3, squeeze: 0.45, back: 1.7 },
  build() {
    const weights = dumbbells(0.044)
    return {
      ...weights,
      pose: (k) => ({
        ...hinge(80, { height: 0.85, back: 0.25, neck: 0.2 }),
        shoulders: { forward: mix(6, -6, k) },
        hands: both((s) => ({ upper: sideways(s, mix(8, 89, k), 2), lower: bent(sideways(s, mix(8, 89, k), 2), v(-s * 0.35, -0.6, 0.35), 18), thumb: v(0, 0, 1) })),
      }),
    }
  },
}

const facePull: Movement = {
  id: 'rope-face-pull',
  view: { turn: 142, tilt: 10 },
  tempo: { out: 1.3, squeeze: 0.5, back: 1.7 },
  build() {
    const held = ropeOn(cableMachine({ z: 1.4, height: 1.62, boom: 0.2, rest: v(0, 1.5, 0.95) }), 'thumb')
    return {
      ...held,
      pose: (k) => ({
        hips: v(0, 0.915, -0.03),
        pelvis: { bend: mix(3, -4, k) },
        head: { bend: mix(-2, 3, k) },
        shoulders: { forward: mix(8, -14, k), up: -4 },
        // Pull towards the forehead while the hands turn out, finishing with the elbows high.
        hands: both((s) => ({
          upper: turnTo(aim(s, 88, -0.02), v(s * 0.97, 0.04, -0.12), k),
          lower: turnTo(aim(s, 98, -0.22), v(-s * 0.62, 0.62, 0.52), k),
          thumb: turnTo(v(-s * 0.5, 0.75, -0.2), v(s * 0.15, 0.35, -1), k),
          radius: 0.0125,
        })),
        feet: {
          L: { at: v(0.13, 0, 0.26), toe: v(0.12, 0, 1), knee: v(0.1, 0, 1) },
          R: { at: v(-0.13, 0, -0.16), toe: v(-0.18, 0, 1), knee: v(-0.1, 0, 1), heel: 8 },
        },
      }),
    }
  },
}

const shrugs: Movement = {
  id: 'dumbbell-shrugs',
  view: { turn: 152, tilt: 6 },
  tempo: { out: 1, squeeze: 0.6, back: 1.4 },
  build() {
    const weights = dumbbells(0.062)
    return {
      ...weights,
      pose: (k) => ({
        ...hinge(3, { back: 0.01 }),
        shoulders: { up: mix(-6, 24, k) },
        hands: both((s) => ({ upper: aim(s, -2, 0.14), lower: aim(s, 7, 0.05), palm: v(-s, 0, 0) })),
      }),
    }
  },
}

const cableRaise: Movement = {
  id: 'single-arm-cable-lateral-raise',
  view: { turn: 14, tilt: 6 },
  tempo: { out: 1.3, squeeze: 0.4, back: 1.8 },
  build() {
    const machine = cableMachine({ x: -0.86, z: 0.16, height: 0.2, tall: 1.7, boom: 0.2, facing: v(1, 0, 0), rest: v(-0.1, 0.7, 0.2) })
    const held = stirrupOn(machine, 'L')
    return {
      ...held,
      frame: () => [machine.pulley.clone().add(v(-0.1, -0.15, 0))],
      pose: (k) => ({
        ...hinge(4, { back: 0.02 }),
        shoulders: { up: -4 },
        hands: {
          L: { upper: turnTo(v(-0.16, -0.95, 0.27), sideways(1, 88, 12), k), lower: bent(turnTo(v(-0.16, -0.95, 0.27), sideways(1, 88, 12), k), v(mix(-0.9, 0, k), -0.1, 1), 22), thumb: v(0, mix(0.2, -0.1, k), 1) },
          R: { upper: aim(-1, -4, 0.16), lower: aim(-1, 14, 0.05), palm: v(1, 0, 0), grip: 0.3 },
        },
      }),
    }
  },
}

export const shoulders: Movement[] = [press, lateralRaise, rearRaise, facePull, shrugs, cableRaise]
