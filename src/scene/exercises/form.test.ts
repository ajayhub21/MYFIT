// @vitest-environment node
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { loadSkeleton } from '../../test/skeleton'
import { Rig, type Side, SIDES } from '../rig'
import { demos } from '.'

/**
 * Measures every demonstration against published technique, so an edit cannot quietly break good form.
 * The criteria are our own summary of ExRx.net's exercise pages and the ACE exercise library.
 */

const athlete = loadSkeleton()
const rig = new Rig(athlete)
const DEG = 180 / Math.PI
const standing = athlete.rest.get('neck01')!.clone().sub(athlete.rest.get('upperleg01L')!)
const UPRIGHT = Math.atan2(standing.z, standing.y) * DEG
const UP = new Vector3(0, 1, 0)

type Arm = { elbow: number; upper: Vector3; lower: Vector3; elbowAt: Vector3; hand: Vector3; shoulder: Vector3 }

function moment(id: string, k: number, repetition = 0) {
  const demo = demos.get(id)!
  const scenery = demo.build()
  const pose = scenery.pose(k, repetition)
  rig.apply(pose)
  scenery.follow?.(rig, k, repetition)
  const hips = rig.joint('upperleg01L').add(rig.joint('upperleg01R')).multiplyScalar(0.5)
  const shoulders = rig.joint('upperarm01L').add(rig.joint('upperarm01R')).multiplyScalar(0.5)
  const arm = (s: Side): Arm => {
    const [shoulder, elbowAt, wrist] = [`upperarm01${s}`, `lowerarm01${s}`, `wrist${s}`].map((name) => rig.joint(name))
    return { elbow: rig.report.elbow[s], shoulder, elbowAt, hand: rig.handle(s).at, upper: elbowAt.clone().sub(shoulder).normalize(), lower: wrist.sub(elbowAt).normalize() }
  }
  const leg = (s: Side) => ({ knee: rig.report.knee[s], hip: rig.joint(`upperleg01${s}`), kneeAt: rig.joint(`lowerleg01${s}`), ankle: rig.joint(`foot${s}`), ball: rig.joint(`toes${s}`) })
  // The neck, not the shoulders: those slide forward and back with the shoulder blades.
  const torso = rig.joint('neck01').sub(hips).normalize()
  return {
    pose,
    report: JSON.parse(JSON.stringify(rig.report)) as Rig['report'],
    hips,
    shoulders,
    /** Hips to the base of the neck. */
    torso,
    /** Degrees the torso tips from standing tall. Positive is forward. */
    lean: Math.atan2(torso.z, torso.y) * DEG - UPRIGHT,
    head: rig.joint('head'),
    L: { ...arm('L'), ...leg('L') },
    R: { ...arm('R'), ...leg('R') },
    grip: rig.handle('L').at.distanceTo(rig.handle('R').at),
  }
}

/** Degrees between a direction and the vertical, whichever way it points. */
const fromVertical = (direction: Vector3) => Math.min(direction.angleTo(UP), Math.PI - direction.angleTo(UP)) * DEG
const start = (id: string) => moment(id, 0)
const end = (id: string) => moment(id, 1)
const steps = [0, 0.25, 0.5, 0.75, 1]
const elbows = (id: string) => steps.map((k) => moment(id, k).L.elbow)

function within(value: number, low: number, high: number) {
  expect(value).toBeGreaterThanOrEqual(low)
  expect(value).toBeLessThanOrEqual(high)
}

/** The elbow keeps one soft bend for the whole repetition. */
function fixedElbow(id: string, low: number, high: number, drift = 3) {
  const all = elbows(id)
  within(Math.min(...all), low, high)
  within(Math.max(...all), low, high)
  expect(Math.max(...all) - Math.min(...all)).toBeLessThanOrEqual(drift)
}

describe('every demonstration', () => {
  it.each([...demos.keys()])('%s stays within reach and normal joint range', (id) => {
    const demo = demos.get(id)!
    for (let repetition = 0; repetition < (demo.sides ?? 1); repetition++) {
      for (const k of steps) {
        const { report } = moment(id, k, repetition)
        for (const [limb, gap] of Object.entries(report.stretch)) expect(Math.abs(gap), `${limb} at ${k}`).toBeLessThan(0.004)
        for (const side of SIDES) {
          within(report.elbow[side], 0, 145)
          within(report.knee[side], 0, 140)
        }
      }
    }
  })

  it.each([...demos.keys()].filter((id) => !['lunges', 'leg-press', 'leg-extension', 'lying-leg-curl', 'walking'].includes(id)))('%s keeps both feet planted', (id) => {
    const first = start(id)
    for (const k of steps) {
      const now = moment(id, k)
      for (const side of SIDES) expect(now[side].ball.distanceTo(first[side].ball)).toBeLessThan(0.002)
    }
  })
})

describe('chest', () => {
  it.each(['flat-barbell-bench-press', 'decline-barbell-press'])('%s: from straight arms to the lower chest, grip wider than the shoulders', (id) => {
    const [top, bottom] = [start(id), end(id)]
    expect(top.L.elbow).toBeLessThanOrEqual(20)
    expect(top.L.hand.x).toBeGreaterThan(top.L.shoulder.x + 0.1)
    // The bar meets the front of the chest between the middle and the lower end of the breastbone.
    const reach = bottom.L.hand.clone().sub(bottom.hips).setX(0)
    within(reach.dot(bottom.torso) / bottom.shoulders.distanceTo(bottom.hips), 0.55, 0.85)
    within(reach.clone().addScaledVector(bottom.torso, -reach.dot(bottom.torso)).length(), 0.15, 0.2)
    if (id.startsWith('decline')) within(bottom.torso.y, -0.45, -0.17)
  })

  it('incline dumbbell press: 45 degree bench, arms extended, down to the sides of the upper chest', () => {
    const [top, bottom] = [start('incline-dumbbell-press'), end('incline-dumbbell-press')]
    // The bench is at 45; a natural arch adds a few degrees at the neck.
    within(-top.lean, 42, 50)
    expect(top.L.elbow).toBeLessThanOrEqual(22)
    expect(bottom.L.hand.x).toBeGreaterThan(bottom.L.shoulder.x)
    within(bottom.L.hand.y - bottom.L.shoulder.y, 0, 0.25)
    expect(bottom.L.elbowAt.y).toBeLessThan(bottom.L.shoulder.y)
  })

  it('incline dumbbell fly: fixed soft elbows, wide to the sides, dumbbells nearly together on top', () => {
    fixedElbow('incline-dumbbell-fly', 10, 40, 8)
    expect(start('incline-dumbbell-fly').grip).toBeLessThan(0.3)
    const bottom = end('incline-dumbbell-fly')
    within(bottom.L.hand.y - bottom.L.shoulder.y, -0.06, 0.12)
    expect(bottom.grip).toBeGreaterThan(1.3)
  })

  it('dumbbell pullover: soft fixed elbows, back until the upper arms are in line with the torso', () => {
    fixedElbow('dumbbell-pullover', 8, 40, 12)
    expect(fromVertical(start('dumbbell-pullover').L.hand.clone().sub(start('dumbbell-pullover').L.shoulder).setX(0))).toBeLessThan(12)
    const back = end('dumbbell-pullover')
    within(back.L.upper.clone().setX(0).normalize().angleTo(back.torso) * DEG, 0, 22)
  })

  it('machine fly: handles at shoulder height, fixed soft elbows, hands meet in front', () => {
    fixedElbow('machine-chest-fly', 10, 35)
    for (const k of steps) {
      const now = moment('machine-chest-fly', k)
      within(now.L.hand.y - now.L.shoulder.y, -0.08, 0.08)
    }
    expect(end('machine-chest-fly').grip).toBeLessThan(0.28)
  })
})

describe('triceps', () => {
  it('rope overhead extension: staggered feet, elbows high, forearms folded back then straight', () => {
    const [low, high] = [start('rope-overhead-triceps-extension'), end('rope-overhead-triceps-extension')]
    expect(low.L.elbow).toBeGreaterThanOrEqual(125)
    expect(high.L.elbow).toBeLessThanOrEqual(20)
    for (const now of [low, high]) {
      within(fromVertical(now.L.upper), 0, 30)
      expect(now.L.upper.y).toBeGreaterThan(0)
    }
    expect(low.L.ball.z - low.R.ball.z).toBeGreaterThan(0.4)
  })

  it('kickback: upper arm level with the floor while the elbow straightens', () => {
    const [bentArm, straight] = [start('dumbbell-triceps-kickback'), end('dumbbell-triceps-kickback')]
    for (const k of steps) within(fromVertical(moment('dumbbell-triceps-kickback', k).L.upper), 85, 90)
    within(bentArm.L.elbow, 80, 100)
    expect(straight.L.elbow).toBeLessThanOrEqual(8)
    within(straight.lean, 70, 95)
  })

  it.each(['rope-triceps-pushdown', 'close-grip-bar-pushdown', 'single-arm-cable-pushdown'])('%s: elbows pinned, folded high then straight', (id) => {
    const [high, low] = [start(id), end(id)]
    expect(high.L.elbow).toBeGreaterThanOrEqual(115)
    expect(low.L.elbow).toBeLessThanOrEqual(20)
    within(fromVertical(high.L.upper), 0, 10)
    expect(high.L.elbowAt.distanceTo(low.L.elbowAt)).toBeLessThan(0.05)
  })

  it('close-grip pushdown really is close, and the rope parts at the bottom', () => {
    expect(end('close-grip-bar-pushdown').grip).toBeLessThan(0.3)
    expect(end('rope-triceps-pushdown').grip).toBeGreaterThan(start('rope-triceps-pushdown').grip + 0.1)
  })
})

describe('back', () => {
  it.each(['front-lat-pulldown', 'close-grip-lat-pulldown'])('%s: arms fully extended, then to the upper chest without leaning far back', (id) => {
    const [high, low] = [start(id), end(id)]
    expect(high.L.elbow).toBeLessThanOrEqual(22)
    within(low.L.hand.y - low.L.shoulder.y, -0.06, 0.12)
    within(-low.lean, 0, 30)
    expect(low.L.elbowAt.y).toBeLessThan(low.L.shoulder.y - 0.1)
  })

  it('front pulldown is wider than the shoulders, the close grip is not', () => {
    expect(start('front-lat-pulldown').grip).toBeGreaterThan(0.8)
    expect(start('close-grip-lat-pulldown').grip).toBeLessThan(0.15)
  })

  it('seated row: soft knees, reach forward, then pull to the waist with the chest up', () => {
    const [reach, pulled] = [start('seated-cable-row'), end('seated-cable-row')]
    within(reach.L.knee, 10, 40)
    expect(reach.L.elbow).toBeLessThanOrEqual(22)
    within(reach.lean, 5, 20)
    within(-pulled.lean, -2, 12)
    within(pulled.L.hand.y - pulled.hips.y, 0.1, 0.3)
    expect(pulled.L.elbowAt.z).toBeLessThan(pulled.shoulders.z)
  })

  it('straight-arm pulldown: bent over, one fixed elbow angle, until the arms reach the sides', () => {
    fixedElbow('straight-arm-cable-pulldown', 20, 35)
    const low = end('straight-arm-cable-pulldown')
    within(low.lean, 20, 40)
    within(fromVertical(low.L.upper), 0, 12)
    expect(start('straight-arm-cable-pulldown').L.hand.y).toBeGreaterThan(start('straight-arm-cable-pulldown').shoulders.y)
  })

  it('bent-over row: flat back 45 to 90 degrees forward, arms long, then the bar to the upper waist', () => {
    const [hang, pulled] = [start('bent-over-barbell-row'), end('bent-over-barbell-row')]
    for (const now of [hang, pulled]) {
      within(now.lean, 45, 90)
      within(now.L.knee, 15, 60)
      expect(Math.abs(now.pose.spine?.bend ?? 0)).toBeLessThan(6)
    }
    expect(hang.L.elbow).toBeLessThanOrEqual(25)
    const reach = pulled.L.hand.clone().sub(pulled.hips).setX(0)
    within(reach.dot(pulled.torso) / pulled.shoulders.distanceTo(pulled.hips), 0.25, 0.6)
    within(reach.clone().addScaledVector(pulled.torso, -reach.dot(pulled.torso)).length(), 0.1, 0.2)
    expect(pulled.L.elbowAt.y).toBeGreaterThan(pulled.L.hand.y)
  })

  it('single-arm cable row: split stance, hand to the side of the torso', () => {
    const [reach, pulled] = [start('single-arm-cable-row'), end('single-arm-cable-row')]
    expect(reach.L.elbow).toBeLessThanOrEqual(20)
    expect(reach.R.ball.z - reach.L.ball.z).toBeGreaterThan(0.4)
    expect(pulled.L.elbowAt.z).toBeLessThan(pulled.shoulders.z)
    within(pulled.L.hand.y - pulled.hips.y, 0.05, 0.35)
  })
})

describe('biceps', () => {
  it.each(['single-arm-dumbbell-curl', 'hammer-curl', 'rope-cable-curl', 'single-arm-cable-curl'])('%s: long arms, then forearms upright with the elbows by the sides', (id) => {
    const [low, high] = [start(id), end(id)]
    expect(low.L.elbow).toBeLessThanOrEqual(28)
    within(fromVertical(high.L.lower), 0, 22)
    expect(high.L.lower.y).toBeGreaterThan(0)
    expect(high.L.elbowAt.distanceTo(low.L.elbowAt)).toBeLessThan(0.13)
  })

  it('dumbbell curl turns the palm to the shoulder; the hammer curl keeps palms facing in', () => {
    const palm = (id: string, k: number) => (moment(id, k), rig.handle('L').palm)
    expect(palm('single-arm-dumbbell-curl', 0).x).toBeLessThan(-0.8)
    expect(palm('single-arm-dumbbell-curl', 1).z).toBeLessThan(-0.8)
    expect(palm('hammer-curl', 1).x).toBeLessThan(-0.8)
  })

  it('preacher curl: upper arms stay on the pad, arms straight at the bottom, forearms upright on top', () => {
    const [low, high] = [start('preacher-curl'), end('preacher-curl')]
    expect(low.L.elbow).toBeLessThanOrEqual(15)
    within(fromVertical(high.L.lower), 0, 12)
    for (const k of steps) expect(moment('preacher-curl', k).L.elbowAt.distanceTo(low.L.elbowAt)).toBeLessThan(0.005)
    within(low.grip, 0.3, 0.45)
  })
})

describe('legs', () => {
  it('squat: hips drop below the top of the knees, knees follow the toes, bar over the feet', () => {
    const bottom = end('barbell-squat')
    expect(bottom.L.hip.y).toBeLessThanOrEqual(bottom.L.kneeAt.y + 0.02)
    const knee = bottom.L.kneeAt.clone().sub(bottom.L.hip).setY(0)
    const foot = bottom.L.ball.clone().sub(bottom.L.ankle).setY(0)
    expect(knee.angleTo(foot) * DEG).toBeLessThan(15)
    for (const k of steps) {
      const now = moment('barbell-squat', k)
      const middle = (now.L.ankle.z + now.L.ball.z) / 2
      expect(Math.abs(now.L.hand.z - middle)).toBeLessThan(0.05)
      expect(Math.abs(now.pose.spine?.bend ?? 0)).toBeLessThan(6)
    }
    within(start('barbell-squat').L.ball.x * 2, 0.36, 0.56)
  })

  it('leg press: soft knees on top, deep bend, soles flat on the sled', () => {
    const [top, bottom] = [start('leg-press'), end('leg-press')]
    within(top.L.knee, 8, 25)
    within(bottom.L.knee, 105, 130)
    const sole = (now: typeof top) => now.L.ball.clone().sub(now.L.ankle).normalize()
    expect(sole(top).angleTo(sole(bottom))).toBeLessThan(0.001)
  })

  it('leg extension: knee stays on the pivot, legs finish straight', () => {
    const [low, high] = [start('leg-extension'), end('leg-extension')]
    within(low.L.knee, 85, 110)
    expect(high.L.knee).toBeLessThanOrEqual(10)
    expect(low.L.kneeAt.distanceTo(high.L.kneeAt)).toBeLessThan(0.01)
  })

  it('lying leg curl: knees just past the edge of the bench, heels towards the body', () => {
    const [low, high] = [start('lying-leg-curl'), end('lying-leg-curl')]
    expect(low.L.knee).toBeLessThanOrEqual(12)
    expect(high.L.knee).toBeGreaterThanOrEqual(100)
    expect(low.L.kneeAt.distanceTo(high.L.kneeAt)).toBeLessThan(0.01)
    within(low.L.kneeAt.z, -0.46, -0.36)
  })

  it.each([0, 1])('lunge, side %i: torso upright, back knee almost on the floor, front knee over the foot', (repetition) => {
    const low = moment('lunges', 1, repetition)
    const [front, rear] = repetition === 0 ? [low.L, low.R] : [low.R, low.L]
    within(low.lean, -2, 12)
    within(rear.kneeAt.y, 0.05, 0.15)
    expect(front.kneeAt.z).toBeLessThan(front.ball.z + 0.03)
    expect(front.kneeAt.z).toBeGreaterThan(front.ankle.z - 0.08)
    expect(Math.abs(front.kneeAt.x - front.ball.x)).toBeLessThan(0.05)
    within(front.knee, 80, 115)
  })
})

describe('shoulders, traps and forearms', () => {
  it('shoulder press: from beside the shoulders with elbows under the wrists, to straight arms', () => {
    const [low, high] = [start('overhead-shoulder-press'), end('overhead-shoulder-press')]
    within(fromVertical(low.L.lower), 0, 10)
    expect(low.L.hand.x).toBeGreaterThan(low.L.shoulder.x + 0.05)
    within(low.L.hand.y - low.L.shoulder.y, 0, 0.24)
    expect(high.L.elbow).toBeLessThanOrEqual(26)
  })

  it.each(['dumbbell-lateral-raise', 'single-arm-cable-lateral-raise'])('%s: soft fixed elbow, up to shoulder height, wrist no higher than the elbow', (id) => {
    fixedElbow(id, 10, 30)
    const high = end(id)
    within(high.L.elbowAt.y - high.L.shoulder.y, -0.05, 0.05)
    expect(high.L.hand.y).toBeLessThanOrEqual(high.L.elbowAt.y + 0.03)
  })

  it('rear delt raise: torso nearly level, upper arms square to it, up to shoulder height', () => {
    fixedElbow('rear-delt-raise', 10, 30)
    const high = end('rear-delt-raise')
    within(high.lean, 72, 95)
    within(high.L.upper.angleTo(high.torso) * DEG, 78, 102)
    expect(high.L.elbowAt.y).toBeGreaterThan(high.L.shoulder.y - 0.05)
  })

  it('face pull: elbows finish at shoulder height with the hands beside the head', () => {
    const [reach, pulled] = [start('rope-face-pull'), end('rope-face-pull')]
    expect(reach.L.elbow).toBeLessThanOrEqual(25)
    within(pulled.L.elbowAt.y - pulled.L.shoulder.y, -0.05, 0.08)
    expect(pulled.L.hand.distanceTo(pulled.head)).toBeLessThan(0.32)
    within(-pulled.lean, 0, 10)
  })

  it('shrugs: straight arms, shoulders lift until their slope is level or higher', () => {
    fixedElbow('dumbbell-shrugs', 0, 15, 1)
    const [low, high] = [start('dumbbell-shrugs'), end('dumbbell-shrugs')]
    expect(high.L.shoulder.y - low.L.shoulder.y).toBeGreaterThan(0.07)
    expect(high.L.shoulder.y).toBeGreaterThanOrEqual(rig.joint('clavicleL').y)
  })

  it.each([
    ['reverse-wrist-curl', -1],
    ['seated-wrist-curl', 1],
  ])('%s: forearms level and still, only the wrist moves through its range', (id, palm) => {
    const [low, high] = [start(id as string), end(id as string)]
    within(fromVertical(low.L.lower), 82, 90)
    expect(low.L.elbowAt.distanceTo(high.L.elbowAt)).toBeLessThan(0.002)
    expect(low.report.wrist.L + high.report.wrist.L).toBeGreaterThan(75)
    expect(Math.sign((moment(id as string, 0.5), rig.handle('L').palm.y))).toBe(palm)
  })
})

describe('recovery', () => {
  it('forward fold: hinges from the hips with soft knees, hands towards the floor', () => {
    const low = end('standing-forward-fold')
    expect(low.lean).toBeGreaterThan(90)
    within(low.L.knee, 5, 40)
    expect(low.L.hand.y).toBeLessThan(0.3)
  })

  it.each([0, 1])('side reach %i: leans to one side without bowing forward', (repetition) => {
    const low = moment('standing-side-reach', 1, repetition)
    expect(Math.sign(low.torso.x)).toBe(repetition === 0 ? 1 : -1)
    expect(Math.abs(low.torso.z)).toBeLessThan(0.1)
    expect(low.L.hand.y).toBeGreaterThan(low.head.y)
  })

  it('walking: one foot is always on the belt and the arms swing against the legs', () => {
    for (let k = 0; k < 1; k += 0.05) {
      const now = moment('walking', k)
      expect(Math.min(now.L.ball.y, now.R.ball.y)).toBeLessThan(0.21)
    }
    const stride = moment('walking', 0)
    expect(Math.sign(stride.L.ball.z - stride.R.ball.z)).toBe(-Math.sign(stride.L.hand.z - stride.R.hand.z))
  })
})
