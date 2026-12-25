import type { Movement } from '../demo'
import { barbell, cableMachine, LAT_BAR, latBar, orient, pulldownStation, rowStation, vHandle } from '../equipment'
import { aim, BODY, both, hinge, mix, mixV, overhand, shoulderAt, sit, v } from '../poses'
import { barOn, stirrupOn } from './shared'

/** Seated pulldown. The chest lifts to meet the bar as the elbows drive down. */
function pulldown(id: string, grip: 'wide' | 'close'): Movement {
  const wide = grip === 'wide'
  return {
    id,
    view: { turn: 146, tilt: 8 },
    tempo: { out: 1.4, squeeze: 0.45, back: 1.8 },
    build() {
      const seat = 0.47
      const top = wide ? v(0, 1.735, 0.07) : v(0, 1.716, 0.1)
      const bottom = wide ? v(0, 1.045, 0.1) : v(0, 1.0, 0.2)
      const hang = wide ? 0.06 : 0.12
      const station = pulldownStation(seat, top.clone().add(v(0, hang, 0)))
      const bar = wide ? latBar() : vHandle()
      const x = wide ? 0.43 : 0.05
      const slope = LAT_BAR.drop / (LAT_BAR.end - LAT_BAR.half)
      return {
        props: [station.root, bar],
        pose(k) {
          const at = mixV(top, bottom, k)
          // The V handle tips with the wrists at the bottom; the lat bar just hangs.
          const line = wide ? station.pulley.clone().sub(at).normalize() : v(0, 1, mix(0, 0.55, k)).normalize()
          bar.position.copy(at)
          orient(bar, v(1, 0, 0), line)
          station.pull(at.clone().addScaledVector(line, hang))
          return {
            ...sit(seat, mix(-5, -17, k), { foot: 0.42, apart: 0.19 }),
            spine: { bend: mix(2, -5, k) },
            head: { bend: mix(-10, 4, k) },
            shoulders: { up: mix(4, -8, k), forward: mix(2, -10, k) },
            hands: both((s) =>
              wide
                ? {
                    at: at.clone().add(v(s * x, -(x - LAT_BAR.half) * slope, 0)),
                    thumb: v(-s, slope, 0),
                    palm: v(0, mix(0.1, -0.38, k), 1),
                    elbow: v(s * mix(1, 0.6, k), mix(-0.4, -1, k), mix(0.35, 0.12, k)),
                    radius: 0.0155,
                  }
                : { at: at.clone().add(v(s * x, 0, 0)), thumb: v(0, 0, -1).addScaledVector(line, line.z), palm: v(-s, 0, 0), elbow: v(s * mix(0.7, 0.35, k), -1, mix(0.5, -0.1, k)) },
            ),
          }
        },
      }
    },
  }
}

const row: Movement = {
  id: 'seated-cable-row',
  view: { turn: 122, tilt: 10 },
  tempo: { out: 1.4, squeeze: 0.45, back: 1.7 },
  build() {
    const seat = 0.36
    const hips = v(0, seat + BODY.seatDepth, -0.05)
    const foot = { at: v(0.12, 0.28, 0.87), up: v(0, 0.34, -0.94), toe: v(0, 0.94, 0.34) }
    const start = v(0, 0.78, 0.742)
    const end = v(0, 0.67, 0.155)
    const station = rowStation({ top: seat, foot, rest: start.clone().add(v(0, 0, 0.12)) })
    const handle = vHandle()
    return {
      props: [station.root, handle],
      pose(k) {
        const at = mixV(start, end, k)
        const line = station.pulley.clone().sub(at).normalize()
        handle.position.copy(at)
        orient(handle, v(1, 0, 0), line)
        station.pull(at.clone().addScaledVector(line, 0.12))
        return {
          hips,
          pelvis: { bend: mix(9, -5, k) },
          spine: { bend: mix(3, -3, k) },
          head: { bend: mix(-6, 2, k) },
          shoulders: { forward: mix(12, -14, k), up: -4 },
          hands: both((s) => ({ at: at.clone().add(v(s * 0.05, 0, 0)), thumb: v(0, 1, 0).addScaledVector(line, -line.y), palm: v(-s, 0, 0), elbow: v(s * mix(0.5, 0.32, k), mix(-1, -0.45, k), mix(0, -1, k)) })),
          feet: both((s) => ({ ...foot, at: foot.at.clone().setX(s * foot.at.x), knee: v(s * 0.1, 1, 0) })),
        }
      },
    }
  },
}

const straightArm: Movement = {
  id: 'straight-arm-cable-pulldown',
  view: { turn: 114, tilt: 8 },
  tempo: { out: 1.5, squeeze: 0.4, back: 1.8 },
  build() {
    const held = barOn(cableMachine({ z: 1.2, height: 2, boom: 0.2, rest: v(0, 1.62, 0.7) }), 0.52)
    return {
      ...held,
      pose(k) {
        // One long arc from eye level to the thighs. The elbows never change their soft bend.
        const upper = mix(108, -6, k)
        const lower = upper + 26
        return {
          ...hinge(28, { height: 0.905, back: 0.14 }),
          shoulders: { forward: mix(6, -6, k), up: mix(0, -6, k) },
          hands: both((s) => ({ upper: aim(s, upper, 0.04), lower: aim(s, lower, -0.08), thumb: v(-s, 0, 0), palm: aim(s, lower - 90), radius: 0.014 })),
        }
      },
    }
  },
}

const bentOverRow: Movement = {
  id: 'bent-over-barbell-row',
  view: { turn: 132, tilt: 20 },
  tempo: { out: 1.3, squeeze: 0.4, back: 1.7 },
  build() {
    const bar = barbell({ radius: 0.19 })
    const body = hinge(60, { height: 0.86, back: 0.21, apart: 0.15, neck: 0.36 })
    const shoulder = shoulderAt(body.hips, 57, 1)
    const low = v(0, shoulder.y - 0.653, shoulder.z + 0.02)
    const high = v(0, 0.815, 0.075)
    return {
      props: [bar],
      pose(k) {
        const at = mixV(low, high, k)
        bar.position.copy(at)
        return {
          ...body,
          shoulders: { forward: mix(8, -14, k) },
          hands: both((s) => ({ ...overhand(s, at.clone().add(v(s * 0.31, 0, 0)), v(0, 0, -1), v(s * mix(0.6, 0.45, k), mix(0.1, 0.75, k), -1)), radius: 0.014 })),
        }
      },
    }
  },
}

const singleRow: Movement = {
  id: 'single-arm-cable-row',
  view: { turn: 112, tilt: 8 },
  tempo: { out: 1.3, squeeze: 0.4, back: 1.7 },
  build() {
    const held = stirrupOn(cableMachine({ z: 1.45, height: 0.95, tall: 1.9, boom: 0.2, rest: v(0.15, 1.1, 0.75) }), 'L')
    return {
      ...held,
      pose: (k) => ({
        hips: v(0, 0.89, -0.04),
        pelvis: { bend: 14, turn: mix(-8, 0, k) },
        spine: { bend: 0, turn: mix(-10, 4, k) },
        head: { bend: -5, turn: mix(12, 0, k) },
        shoulders: { L: { forward: mix(12, -14, k) }, R: {} },
        hands: {
          L: { upper: aim(1, mix(70, -38, k), mix(0.02, 0.14, k)), lower: aim(1, mix(82, 78, k), mix(-0.1, -0.06, k)), palm: v(-1, 0, 0) },
          R: { upper: aim(-1, 2, 0.16), lower: aim(-1, 16, 0.05), palm: v(1, 0, 0), grip: 0.3 },
        },
        feet: {
          L: { at: v(0.13, 0, -0.26), toe: v(0.2, 0, 1), knee: v(0.12, 0, 1), heel: 14 },
          R: { at: v(-0.13, 0, 0.3), toe: v(-0.08, 0, 1), knee: v(-0.05, 0, 1) },
        },
      }),
    }
  },
}

export const back: Movement[] = [pulldown('front-lat-pulldown', 'wide'), pulldown('close-grip-lat-pulldown', 'close'), row, straightArm, bentOverRow, singleRow]
