import type { Movement } from '../demo'
import { cableMachine, ezBar, EZ_TILT, preacherBench } from '../equipment'
import { aim, BODY, both, hinge, mix, stand, turnTo, v } from '../poses'
import { DEG } from '../rig'
import { barIn, dumbbells, ropeOn, stirrupOn } from './shared'

const relaxed = (s: number) => ({ upper: aim(s, -4, 0.14), lower: aim(s, 11, 0.05), palm: v(-s, 0, 0), grip: 0.3 })

/** Standing curl. The elbows stay by the ribs, then drift forward a little so the forearms finish upright. */
function curl(id: string, kind: 'single' | 'hammer' | 'rope' | 'cable'): Movement {
  const single = kind === 'single' || kind === 'cable'
  const neutral = kind === 'hammer' || kind === 'rope'
  return {
    id,
    view: kind === 'rope' ? { turn: 74, tilt: 8 } : kind === 'cable' ? { turn: 62, tilt: 8 } : { turn: 36, tilt: 6 },
    tempo: { out: 1.3, squeeze: 0.4, back: 1.8 },
    build() {
      const machine = () => cableMachine({ z: 0.95, height: 0.2, tall: 1.7, boom: 0.2, rest: v(0, 0.6, 0.35) })
      const held = kind === 'rope' ? ropeOn(machine(), 'thumb') : kind === 'cable' ? stirrupOn(machine(), 'L') : dumbbells(0.052, single ? ['L'] : undefined)
      return {
        ...held,
        pose: (k) => ({
          ...hinge(kind === 'rope' || kind === 'cable' ? 0 : 2, { back: 0.01 }),
          shoulders: { up: -4 },
          hands: both((s) => {
            if (single && s < 0) return relaxed(s)
            const upper = mix(kind === 'rope' ? 3 : -2, kind === 'rope' ? 26 : 24, k * k)
            return {
              upper: aim(s, upper, 0.1),
              lower: aim(s, upper + mix(kind === 'rope' ? 20 : 9, 141, k), kind === 'rope' ? mix(-0.18, -0.24, k) : mix(0.06, -0.06, k)),
              // Dumbbells start alongside the thigh and turn palm-up on the way.
              ...(neutral ? { palm: v(-s, 0, 0) } : { thumb: kind === 'single' ? turnTo(v(s * 0.2, 0, 1), v(s, 0, 0), Math.min(k / 0.55, 1)) : v(s, 0, 0) }),
              radius: kind === 'rope' ? 0.0125 : 0.0155,
            }
          }),
        }),
      }
    },
  }
}

const preacher: Movement = {
  id: 'preacher-curl',
  view: { turn: 58, tilt: 12 },
  tempo: { out: 1.4, squeeze: 0.4, back: 1.9 },
  build() {
    const seat = 0.46
    const held = barIn(ezBar(), 0.0135)
    const bench = preacherBench({ edge: v(0, 0.83, 0.05), angle: 45, seat, seatZ: -0.27 })
    return {
      ...held,
      props: [...held.props, bench],
      pose(k) {
        // The backs of the arms stay flat on the pad for the whole repetition.
        const lower = 45 + mix(9, 129, k)
        return {
          hips: v(0, seat + BODY.seatDepth, -0.25),
          pelvis: { bend: 22 },
          spine: { bend: 4 },
          head: { bend: -6 },
          shoulders: { forward: 12 },
          hands: both((s) => ({
            upper: aim(s, 45, -0.04),
            lower: aim(s, lower, 0),
            thumb: v(s * Math.cos(EZ_TILT * DEG), 0, 0).addScaledVector(aim(s, lower + 90), Math.sin(EZ_TILT * DEG)),
            palm: aim(s, lower + 90),
            radius: 0.0135,
          })),
          feet: stand(0.27, 0.13, 16, v(0.35, 0.8, 1)),
        }
      },
    }
  },
}

export const biceps: Movement[] = [
  curl('single-arm-dumbbell-curl', 'single'),
  curl('hammer-curl', 'hammer'),
  curl('rope-cable-curl', 'rope'),
  curl('single-arm-cable-curl', 'cable'),
  preacher,
]
