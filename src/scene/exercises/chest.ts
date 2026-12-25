import type { Movement } from '../demo'
import { barbell, dumbbell, flatBench, flyMachine, inclineBench, orient, rod, roller, uprights } from '../equipment'
import { bent, BODY, both, mix, mixV, overhand, recline, stand, v } from '../poses'
import { type ArmReach, DEG, type HandPose, SIDES } from '../rig'
import { dumbbells } from './shared'

/** Lying on a flat bench, head towards -z. */
const FLAT = { top: 0.44, hipsZ: 0.35 }

function benchPress(id: string, options: { decline?: number } = {}): Movement {
  const slope = options.decline ?? 0
  return {
    id,
    view: { turn: 52, tilt: 20 },
    tempo: { out: 1.8, squeeze: 0.25, back: 1.3 },
    build() {
      const bar = barbell({ radius: 0.2 })
      const lying = recline(-slope, FLAT.top, FLAT.hipsZ)
      const body = { ...lying, hips: slope ? lying.hips : v(0, FLAT.top + BODY.backDepth, FLAT.hipsZ) }
      const shoulder = body.shoulder(1)
      const top = v(0, shoulder.y + (slope ? 0.584 : 0.592), shoulder.z + 0.005)
      const chest = body.hips.clone().addScaledVector(body.along, slope ? 0.3 : 0.325).addScaledVector(body.out, 0.168)
      const bench = slope
        ? inclineBench({ angle: -slope, top: FLAT.top, hinge: FLAT.hipsZ, seat: 0.3, back: 1.0 })
        : flatBench({ top: FLAT.top })
      const rack = uprights({ height: top.y - 0.05, z: shoulder.z - 0.2 })
      // On a decline the feet hook under a brace, so the lifter cannot slide towards their head.
      const brace = slope ? [roller(0.62, 0.05), roller(0.62, 0.05)] : []
      const post = slope ? [rod(v(0, 0.05, body.hips.z + 0.42), v(0, FLAT.top - 0.02, body.hips.z + 0.3), 0.026)] : []
      return {
        props: [bar, bench, rack, ...brace, ...post],
        follow(rig) {
          const [knee, ankle] = ['lowerleg01', 'foot'].map((name) => rig.joint(`${name}L`).setX(0))
          brace[0]?.position.copy(knee).add(v(0, -0.1, -0.045))
          brace[1]?.position.copy(ankle).add(v(0, 0.075, 0.1))
        },
        pose(k) {
          // The bar drifts from over the shoulders to the lower chest on the way down.
          const at = mixV(top, chest, k)
          bar.position.copy(at)
          return {
            hips: body.hips,
            pelvis: { bend: body.bend },
            spine: { bend: -6 },
            head: { bend: 8 },
            shoulders: { forward: -7, up: -4 },
            hands: both((s) => overhand(s, at.clone().add(v(s * 0.375, 0, 0)), v(0, 0.34, 0.94), v(s * mix(0.8, 0.35, k), mix(-0.1, -1, k), mix(0.45, 0.12, k)))),
            feet: both((s) => ({ at: v(s * 0.29, 0, body.hips.z + 0.44), toe: v(s * 0.22, 0, 1), knee: v(s * 0.3, 1, 0.6) })),
          }
        },
        frame: () => [v(0.95, 0.5, shoulder.z), v(-0.95, 0.5, shoulder.z)],
      }
    },
  }
}

const inclinePress: Movement = {
  id: 'incline-dumbbell-press',
  view: { turn: 48, tilt: 12 },
  tempo: { out: 1.8, squeeze: 0.25, back: 1.3 },
  build() {
    const body = recline(45, 0.44)
    const weights = dumbbells()
    const hand = (s: 1 | -1, k: number): ArmReach => {
      const shoulder = body.shoulder(s)
      const top = shoulder.clone().add(v(-s * 0.055, 0.642, 0.05))
      const elbow = shoulder.clone().addScaledVector(v(s * 0.66, -0.72, 0.22).normalize(), BODY.upperArm)
      const bottom = elbow.add(v(s * 0.012, BODY.forearm, 0))
      const at = mixV(top, bottom, k)
      at.x += s * Math.sin(k * Math.PI) * 0.03
      return {
        at,
        thumb: v(-s, mix(0, 0.1, k), mix(0.12, 0.3, k)),
        palm: v(0, 0.1, 1),
        elbow: v(s * mix(0.9, 0.5, k), mix(-0.1, -1, k), mix(0.3, 0.2, k)),
      }
    }
    return {
      props: [inclineBench({ angle: 45 }), ...weights.props],
      follow: weights.follow,
      pose(k) {
        return {
          hips: body.hips,
          pelvis: { bend: body.bend },
          spine: { bend: -5 },
          head: { bend: 10 },
          shoulders: { forward: -6, up: -3 },
          hands: both((s) => hand(s, k)),
          feet: stand(0.25, 0.52, 16, v(0.35, 0.7, 1)),
        }
      },
    }
  },
}

const inclineFly: Movement = {
  id: 'incline-dumbbell-fly',
  view: { turn: 40, tilt: 14 },
  tempo: { out: 2, squeeze: 0.3, back: 1.6 },
  build() {
    const body = recline(45, 0.44)
    const weights = dumbbells(0.05)
    return {
      props: [inclineBench({ angle: 45 }), ...weights.props],
      follow: weights.follow,
      pose(k) {
        const hands = both<HandPose>((s) => {
          // A wide arc, like hugging a barrel. The elbows keep one soft bend: out on top, down at the bottom.
          const open = mix(2, 97, k) * DEG
          const upper = v(s * Math.sin(open), Math.cos(open), 0.04)
          const inward = v(-s * Math.cos(open), Math.sin(open), 0)
          return { upper, lower: bent(upper, inward, 24), thumb: v(0, 0.1, -1), radius: 0.0155 }
        })
        return {
          hips: body.hips,
          pelvis: { bend: body.bend },
          spine: { bend: -5 },
          head: { bend: 10 },
          shoulders: { forward: mix(0, -8, k), up: -3 },
          hands,
          feet: stand(0.25, 0.52, 16, v(0.35, 0.7, 1)),
        }
      },
    }
  },
}

const pullover: Movement = {
  id: 'dumbbell-pullover',
  view: { turn: 74, tilt: 12 },
  tempo: { out: 2, squeeze: 0.3, back: 1.6 },
  build() {
    const weight = dumbbell(0.066)
    const hips = v(0, FLAT.top + BODY.backDepth, FLAT.hipsZ)
    return {
      props: [weight, flatBench({ top: FLAT.top })],
      pose(k) {
        const shoulder = v(0, hips.y + BODY.shoulder.front, hips.z - BODY.shoulder.up)
        // From above the chest to behind the head, arms long with a constant soft bend.
        const angle = mix(4, 98, k) * DEG
        const along = v(0, Math.cos(angle), -Math.sin(angle))
        // The shoulders slide up with the arms, so the hands travel further to keep the bend the same.
        const at = shoulder.clone().addScaledVector(along, mix(0.548, 0.6215, k))
        // Both palms press flat against the inside of the top plate; thumbs and fingers make a diamond around the handle.
        const across = v(0, Math.sin(angle), Math.cos(angle))
        weight.position.copy(at).addScaledVector(along, -0.055)
        orient(weight, along, v(1, 0, 0))
        return {
          hips,
          pelvis: { bend: -90 },
          spine: { bend: -5 },
          head: { bend: 6 },
          shoulders: { forward: 4 },
          hands: both<HandPose>((s) => ({
            at: at.clone().add(v(s * 0.047, 0, 0)).addScaledVector(along, -0.012),
            thumb: v(-s * 0.8, 0, 0).addScaledVector(across, 0.6),
            palm: along,
            elbow: v(s * 0.75, 0, 0).addScaledVector(across, 0.75),
            grip: 0.12,
            radius: 0.012,
          })),
          feet: both((s) => ({ at: v(s * 0.27, 0, hips.z + 0.44), toe: v(s * 0.2, 0, 1), knee: v(s * 0.25, 1, 0.6) })),
        }
      },
    }
  },
}

const machineFly: Movement = {
  id: 'machine-chest-fly',
  view: { turn: 30, tilt: 10 },
  tempo: { out: 1.5, squeeze: 0.45, back: 1.8 },
  build() {
    const body = recline(84, 0.47)
    const machine = flyMachine({ top: 0.47, hinge: 0, back: 84, shoulder: body.shoulder(1) })
    return {
      props: [machine.root],
      pose: (k) => ({
        hips: body.hips,
        pelvis: { bend: body.bend },
        shoulders: { forward: mix(-6, 6, k), up: -4 },
        // The arms sweep around the chest at one height, elbows held at the same soft bend.
        hands: both<HandPose>((s) => {
          const sweep = mix(-6, 84, k) * DEG
          const across = sweep + 24 * DEG
          return {
            upper: v(s * Math.cos(sweep), -0.12, Math.sin(sweep)),
            lower: v(s * Math.cos(across), 0.02, Math.sin(across)),
            thumb: v(0, 1, 0),
            radius: 0.0165,
          }
        }),
        feet: stand(0.24, 0.5, 14, v(0.3, 0.8, 1)),
      }),
      follow(rig, k) {
        machine.move(SIDES.map((side) => rig.handle(side, 0.0165).at))
        machine.lift(k * 0.32)
      },
      frame: () => [v(0.3, body.shoulder(1).y + 0.5, body.shoulder(1).z)],
    }
  },
}

export const chest: Movement[] = [machineFly, benchPress('flat-barbell-bench-press'), benchPress('decline-barbell-press', { decline: 18 }), inclinePress, inclineFly, pullover]
