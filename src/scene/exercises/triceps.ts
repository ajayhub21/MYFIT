import type { Movement } from '../demo'
import { cableMachine, flatBench } from '../equipment'
import { aim, BODY, both, hinge, legTo, mix, v } from '../poses'
import { barOn, dumbbells, ropeOn, stirrupOn } from './shared'

const ropeOverhead: Movement = {
  id: 'rope-overhead-triceps-extension',
  view: { turn: 66, tilt: 6 },
  tempo: { out: 1.4, squeeze: 0.4, back: 1.8 },
  build() {
    const machine = cableMachine({ z: -1.15, height: 0.3, rest: v(0, 1.4, -0.45) })
    const held = ropeOn(machine, 'littleFinger')
    return {
      ...held,
      pose(k) {
        // Upper arms stay beside the head; only the forearms travel, from behind the neck to overhead.
        const upper = mix(156, 166, k)
        return {
          hips: v(0, 0.885, 0),
          pelvis: { bend: 13 },
          spine: { bend: 2 },
          head: { bend: -9 },
          hands: both((s) => ({
            upper: aim(s, upper, 0.05),
            lower: aim(s, upper + mix(138, 9, k), mix(-0.4, -0.2, k)),
            palm: v(-s, 0, mix(0, 0.7, k)),
            radius: 0.0125,
          })),
          feet: {
            L: { at: v(0.12, 0, 0.34), toe: v(0.1, 0, 1), knee: v(0.1, 0, 1) },
            R: { at: v(-0.12, 0, -0.24), toe: v(-0.16, 0, 1), knee: v(-0.1, 0, 1), heel: 24 },
          },
        }
      },
    }
  },
}

const kickback: Movement = {
  id: 'dumbbell-triceps-kickback',
  view: { turn: 66, tilt: 14 },
  tempo: { out: 1.2, squeeze: 0.5, back: 1.5 },
  build() {
    const top = 0.44
    const weight = dumbbells(0.05, ['L'])
    const bench = flatBench({ top, from: -0.62, to: 0.52 })
    bench.position.x = -0.17
    const hips = v(0, 0.915, -0.2)
    return {
      props: [...weight.props, bench],
      follow: weight.follow,
      // One knee and one hand on the bench, back flat, working arm level with the floor.
      pose: (k) => ({
        hips,
        pelvis: { bend: 82 },
        head: { bend: -14 },
        hands: {
          L: { upper: aim(1, -91, 0.03), lower: aim(1, mix(-2, -87, k), 0), palm: v(-1, 0, 0), radius: 0.0155 },
          R: { at: v(-0.2, top, hips.z + 0.49), thumb: v(1, 0, 0.1), palm: v(0, -1, 0), elbow: v(-1, 0, -0.4), grip: 0, radius: 0 },
        },
        feet: {
          L: { at: v(0.17, 0, -0.16), toe: v(0.12, 0, 1), knee: v(0.1, 0, 1) },
          R: legTo(hips.clone().add(v(-BODY.hip, 0, 0)), v(-0.06, -1, 0.04), v(0, 0.01, -1), 62),
        },
      }),
    }
  },
}

/** Elbows pinned to the sides, forearms sweep from chest height down to the thighs. One-handed it is done palm up. */
function pushdown(id: string, grip: 'rope' | 'bar' | 'single'): Movement {
  return {
    id,
    view: { turn: grip === 'single' ? 104 : 118, tilt: 8 },
    tempo: { out: 1.3, squeeze: 0.45, back: 1.7 },
    build() {
      const machine = cableMachine({ z: 0.86, height: 1.98, boom: 0.22, rest: v(0, 1.45, 0.45) })
      const held = grip === 'rope' ? ropeOn(machine, 'littleFinger') : grip === 'bar' ? barOn(machine, 0.4) : stirrupOn(machine, 'L')
      return {
        ...held,
        pose(k) {
          const lower = mix(126, 11, k)
          const reach = grip === 'rope' ? mix(-0.4, -0.12, k) : grip === 'bar' ? mix(-0.34, -0.26, k) : mix(-0.22, 0, k)
          const working = (s: number) => ({
            upper: aim(s, 3, grip === 'bar' ? mix(0.05, -0.04, k) : 0.06),
            lower: aim(s, lower, reach),
            ...(grip === 'rope' ? { palm: v(-s, 0, 0).addScaledVector(aim(s, lower - 90), mix(0.1, 1.4, k)) } : grip === 'bar' ? { thumb: v(-s, 0, 0), palm: aim(s, lower - 90) } : { thumb: v(s, 0, 0) }),
            radius: grip === 'rope' ? 0.0125 : 0.014,
          })
          const resting = (s: number) => ({ upper: aim(s, -6, 0.16), lower: aim(s, 12, 0.04), palm: v(-s, 0, 0), grip: 0.3 })
          return {
            ...hinge(9, { back: 0.04, neck: 0.2 }),
            shoulders: { up: -5 },
            hands: both((s) => (grip === 'single' && s < 0 ? resting(s) : working(s))),
          }
        },
      }
    },
  }
}

export const triceps: Movement[] = [
  ropeOverhead,
  kickback,
  pushdown('rope-triceps-pushdown', 'rope'),
  pushdown('close-grip-bar-pushdown', 'bar'),
  pushdown('single-arm-cable-pushdown', 'single'),
]
