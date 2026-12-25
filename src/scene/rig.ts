import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Athlete } from './athlete'

/**
 * Poses the athlete from constraints rather than joint angles: where the hips are, where each hand
 * grips and which way the palm faces, where each foot stands. Two-bone inverse kinematics finds the
 * elbows and knees, so hands never slide on a bar and feet never skate on the floor.
 *
 * World space is in metres with y up. The athlete faces +z, so their left side is +x.
 */

export type Side = 'L' | 'R'
export const SIDES: readonly Side[] = ['L', 'R']

interface Grip {
  /** 0 = open hand, 1 = closed around a handle. */
  grip?: number
  /** Distance from palm to the middle of the handle. */
  radius?: number
  /** Metres the handle has rolled from the palm towards the fingertips. */
  roll?: number
}

/** An arm placed by its hand, for bars and fixed handles. The elbow is solved. */
export interface ArmReach extends Grip {
  /** Centre of the grip. */
  at: Vector3
  /** Along the handle, from the little finger towards the thumb. */
  thumb: Vector3
  /** The way the palm faces. */
  palm: Vector3
  /** Rough direction the elbow points. */
  elbow: Vector3
}

/** An arm placed by its joints, for dumbbells and ropes that follow the hand. The elbow stays put. */
export interface ArmAim extends Grip {
  /** Shoulder to elbow. */
  upper: Vector3
  /** Elbow to wrist. */
  lower: Vector3
  /** Rough direction of the thumb or of the palm. With only one of them the wrist stays straight. */
  thumb?: Vector3
  palm?: Vector3
  /** Degrees the wrist bends towards the palm. */
  flex?: number
}

export type HandPose = ArmReach | ArmAim

export interface FootPose {
  /** Middle of the sole. */
  at: Vector3
  toe: Vector3
  /** Out of the top of the foot. */
  up?: Vector3
  /** Rough direction the knee points. */
  knee: Vector3
  /** Degrees the heel lifts, rolling over the ball of the foot. */
  heel?: number
}

export interface Angles {
  /** Degrees. Positive bows forward. */
  bend?: number
  /** Positive leans to the athlete's left. */
  lean?: number
  /** Positive turns to the athlete's left. */
  turn?: number
}

export interface Pose {
  /** Midpoint between the hip joints. */
  hips: Vector3
  pelvis: Angles
  /** Chest relative to the pelvis, spread along the spine. */
  spine?: Angles
  /** Head relative to the chest, spread along the neck. */
  head?: Angles
  /** Shoulder blades: degrees raised (shrug) and drawn forward, on top of the automatic rhythm. */
  shoulders?: { up?: number; forward?: number } | Record<Side, { up?: number; forward?: number }>
  hands: Record<Side, HandPose>
  feet: Record<Side, FootPose>
}

export const DEG = Math.PI / 180
/** Thickness of the trainers' soles, below the bare foot. */
export const SOLE = 0.0174

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const ramp = (v: number, from: number, to: number) => {
  const t = clamp((v - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

export function angles({ bend = 0, lean = 0, turn = 0 }: Angles = {}, scale = 1): Quaternion {
  const q = new Quaternion().setFromAxisAngle(Y, turn * scale * DEG)
  q.multiply(new Quaternion().setFromAxisAngle(X, bend * scale * DEG))
  return q.multiply(new Quaternion().setFromAxisAngle(Z, -lean * scale * DEG))
}

/** The rotation that carries one pair of perpendicular directions onto another. */
function align(fromA: Vector3, fromB: Vector3, toA: Vector3, toB: Vector3): Quaternion {
  const basis = (a: Vector3, b: Vector3) => {
    const first = a.clone().normalize()
    const second = b.clone().addScaledVector(first, -b.dot(first)).normalize()
    return new Matrix4().makeBasis(first, second, new Vector3().crossVectors(first, second))
  }
  return new Quaternion().setFromRotationMatrix(basis(toA, toB).multiply(basis(fromA, fromB).transpose()))
}

/** Signed angle of the part of `q` that spins about `axis`. */
function twistAngle(q: Quaternion, axis: Vector3): number {
  const angle = 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w)
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

const spin = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle)

const SPINE_SHARE = { spine05: 0.16, spine04: 0.38, spine03: 0.6, spine02: 0.82, spine01: 1 } as const
const NECK_SHARE = { neck01: 0.3, neck02: 0.65, head: 1 } as const
/** Handle centre from the middle of the knuckles, in the hand's own axes (metres). */
const GRIP = { forward: 0.003, palm: 0.013 }
/** Half the thickness of a finger. */
const FINGER = 0.0078
/** Directions of the three thumb bones around a handle: along the fingers, thumb side, out of the palm. */
const THUMB = [
  [0.695, 0.464, 0.55],
  [0.779, 0.176, 0.603],
  [0.66, -0.64, 0.38],
] as const

interface ArmRest {
  shoulder: Vector3
  elbow: Vector3
  wrist: Vector3
  upper: Vector3
  lower: Vector3
  hinge: Vector3
  upperLength: number
  lowerLength: number
  fingers: Vector3
  thumb: Vector3
  palm: Vector3
  knuckles: Vector3
  /** Index to little finger: base joint in the hand's plane, bone lengths and rest directions. */
  digits: { forward: number; out: number; lengths: number[]; directions: Vector3[] }[]
  thumbs: Vector3[]
}

interface LegRest {
  hip: Vector3
  ankle: Vector3
  ball: Vector3
  sole: Vector3
  upper: Vector3
  lower: Vector3
  toe: Vector3
  upperLength: number
  lowerLength: number
}

/** What the solver had to do, for checking poses while authoring them. */
export interface SolveReport {
  /** Metres by which a hand or foot target was out of reach. */
  stretch: Record<string, number>
  elbow: Record<Side, number>
  knee: Record<Side, number>
  /** Forearm rotation away from the relaxed pose, degrees. */
  forearm: Record<Side, number>
  /** Bend at the wrist, degrees. */
  wrist: Record<Side, number>
}

export class Rig {
  private readonly names: string[]
  private readonly parent: number[]
  private readonly index = new Map<string, number>()
  private readonly restPosition: Vector3[]
  private readonly rotation: Quaternion[]
  private readonly position: Vector3[]
  private readonly arm: Record<Side, ArmRest>
  private readonly leg: Record<Side, LegRest>
  private readonly pivot: Vector3
  readonly report: SolveReport = {
    stretch: {},
    elbow: { L: 0, R: 0 },
    knee: { L: 0, R: 0 },
    forearm: { L: 0, R: 0 },
    wrist: { L: 0, R: 0 },
  }

  constructor(private readonly athlete: Athlete) {
    this.names = [...athlete.bones.keys()]
    this.names.forEach((name, i) => this.index.set(name, i))
    this.parent = this.names.map((name) => this.index.get(athlete.bones.get(name)!.parent?.name ?? '') ?? -1)
    this.restPosition = this.names.map((name) => athlete.rest.get(name)!)
    this.rotation = this.names.map(() => new Quaternion())
    this.position = this.names.map(() => new Vector3())
    this.pivot = this.rest('upperleg01L').clone().add(this.rest('upperleg01R')).multiplyScalar(0.5)
    this.arm = { L: this.measureArm('L'), R: this.measureArm('R') }
    this.leg = { L: this.measureLeg('L'), R: this.measureLeg('R') }
  }

  private rest(name: string): Vector3 {
    const found = this.athlete.rest.get(name)
    if (!found) throw new Error(`The athlete has no joint called ${name}`)
    return found
  }

  private measureArm(side: Side): ArmRest {
    const shoulder = this.rest(`upperarm01${side}`)
    const elbow = this.rest(`lowerarm01${side}`)
    const wrist = this.rest(`wrist${side}`)
    const upper = elbow.clone().sub(shoulder)
    const lower = wrist.clone().sub(elbow)
    const knuckle = [2, 3, 4, 5].map((f) => this.rest(`finger${f}-1${side}`))
    const knuckles = knuckle.reduce((sum, k) => sum.add(k), new Vector3()).multiplyScalar(0.25)
    const fingers = knuckles.clone().sub(wrist).normalize()
    const thumb = knuckle[0].clone().sub(knuckle[3])
    thumb.addScaledVector(fingers, -thumb.dot(fingers)).normalize()
    const palm = new Vector3().crossVectors(fingers, thumb).multiplyScalar(side === 'L' ? 1 : -1)
    const chain = (finger: number) => {
      const joints = [1, 2, 3].map((j) => this.rest(`finger${finger}-${j}${side}`))
      const ends = [joints[1], joints[2], this.athlete.tips.get(`finger${finger}-3${side}`)!]
      const bones = joints.map((joint, i) => ends[i].clone().sub(joint))
      const base = joints[0].clone().sub(knuckles)
      return {
        forward: base.dot(fingers),
        out: base.dot(palm),
        lengths: bones.map((bone) => bone.length()),
        directions: bones.map((bone) => bone.normalize()),
      }
    }
    return {
      shoulder,
      elbow,
      wrist,
      upperLength: upper.length(),
      lowerLength: lower.length(),
      hinge: new Vector3().crossVectors(upper, lower).normalize(),
      upper: upper.normalize(),
      lower: lower.normalize(),
      fingers,
      thumb,
      palm,
      knuckles,
      digits: [2, 3, 4, 5].map(chain),
      thumbs: chain(1).directions,
    }
  }

  private measureLeg(side: Side): LegRest {
    const hip = this.rest(`upperleg01${side}`)
    const knee = this.rest(`lowerleg01${side}`)
    const ankle = this.rest(`foot${side}`)
    const ball = this.rest(`toes${side}`)
    const upper = knee.clone().sub(hip)
    const lower = ankle.clone().sub(knee)
    return {
      hip,
      ankle,
      ball,
      sole: new Vector3(ankle.x, -SOLE, ankle.z + 0.055),
      toe: new Vector3(ball.x - ankle.x, 0, ball.z - ankle.z).normalize(),
      upperLength: upper.length(),
      lowerLength: lower.length(),
      upper: upper.normalize(),
      lower: lower.normalize(),
    }
  }

  private set(name: string, rotation: Quaternion): void {
    this.rotation[this.index.get(name)!].copy(rotation)
  }

  private turnOf(name: string): Quaternion {
    return this.rotation[this.index.get(name)!]
  }

  /** Where a rest-pose point ends up if it moves rigidly with `bone`. */
  private carried(bone: string, point: Vector3): Vector3 {
    const i = this.index.get(bone)!
    return point.clone().sub(this.restPosition[i]).applyQuaternion(this.rotation[i]).add(this.position[i])
  }

  /** Recomputes the joint position of `bone` from its parent, which must be up to date. */
  private place(bone: string): Vector3 {
    const i = this.index.get(bone)!
    const p = this.parent[i]
    return this.position[i]
      .copy(this.restPosition[i])
      .sub(this.restPosition[p])
      .applyQuaternion(this.rotation[p])
      .add(this.position[p])
  }

  /** Joint position after the last solve. */
  joint(name: string): Vector3 {
    return this.position[this.index.get(name)!].clone()
  }

  /** Rotation of a bone after the last solve, relative to the rest pose. */
  turn(name: string): Quaternion {
    return this.turnOf(name).clone()
  }

  /** The handle a hand holds after the last solve: its centre, and directions fixed to the hand. */
  handle(side: Side, radius = 0.015, roll = 0): { at: Vector3; thumb: Vector3; palm: Vector3; fingers: Vector3 } {
    const turn = this.turnOf(`wrist${side}`)
    const { thumb, palm, fingers } = this.arm[side]
    const carry = (axis: Vector3) => axis.clone().applyQuaternion(turn)
    return { at: this.carried(`wrist${side}`, this.gripRest(side, radius, roll)), thumb: carry(thumb), palm: carry(palm), fingers: carry(fingers) }
  }

  private gripRest(side: Side, radius: number, roll = 0): Vector3 {
    const arm = this.arm[side]
    return arm.knuckles
      .clone()
      .addScaledVector(arm.palm, GRIP.palm + radius)
      .addScaledVector(arm.fingers, GRIP.forward + roll)
  }

  apply(pose: Pose): void {
    const pelvis = angles(pose.pelvis)
    this.set('root', pelvis)
    this.position[this.index.get('root')!]
      .copy(this.rest('root'))
      .sub(this.pivot)
      .applyQuaternion(pelvis)
      .add(pose.hips)

    for (const [bone, share] of Object.entries(SPINE_SHARE)) {
      this.set(bone, pelvis.clone().multiply(angles(pose.spine, share)))
      this.place(bone)
    }
    const chest = this.turnOf('spine01').clone()
    for (const [bone, share] of Object.entries(NECK_SHARE)) {
      this.set(bone, chest.clone().multiply(angles(pose.head, share)))
      this.place(bone)
    }

    for (const side of SIDES) {
      this.solveArm(side, pose, chest)
      this.solveLeg(side, pose.feet[side], pelvis)
    }
    this.write()
  }

  private solveArm(side: Side, pose: Pose, chest: Quaternion): void {
    const arm = this.arm[side]
    const hand = pose.hands[side]
    const sign = side === 'L' ? 1 : -1
    const radius = hand.radius ?? 0.015

    const { thumb, palm } = this.aimHand(hand, sign)
    const handTurn = align(arm.thumb, arm.palm, thumb, palm)

    const shoulders = pose.shoulders ?? {}
    const extra = side in shoulders ? (shoulders as Record<Side, { up?: number; forward?: number }>)[side] : (shoulders as { up?: number; forward?: number })
    const down = new Vector3(0, -1, 0).applyQuaternion(chest)
    const front = new Vector3(0, 0, 1).applyQuaternion(chest)

    // The shoulder blade follows the arm: it lifts as the arm rises and slides around the ribs as
    // the arm reaches forward or back.
    const follow = (upper: Vector3): Vector3 => {
      const raised = upper.angleTo(down) / DEG
      const up = 26 * ramp(raised, 45, 175) + (extra.up ?? 0)
      const forward = 12 * upper.dot(front) * ramp(raised, 20, 80) + (extra.forward ?? 0)
      const blade = chest
        .clone()
        .multiply(spin(Y, -sign * forward * DEG))
        .multiply(spin(Z, sign * up * DEG))
      this.set(`clavicle${side}`, blade)
      this.place(`clavicle${side}`)
      return this.carried(`clavicle${side}`, arm.shoulder)
    }

    let solved: { upper: Vector3; lower: Vector3; hinge: Vector3; stretch: number; wrist?: Vector3 }
    if ('upper' in hand) {
      const upper = hand.upper.clone().normalize()
      const lower = hand.lower.clone().normalize()
      follow(upper)
      solved = { upper, lower, hinge: new Vector3().crossVectors(upper, lower).normalize(), stretch: 0 }
    } else {
      const wrist = arm.wrist.clone().sub(this.gripRest(side, radius)).applyQuaternion(handTurn).add(hand.at)
      solved = this.reach(this.carried('spine01', arm.shoulder), wrist, hand.elbow, arm.upperLength, arm.lowerLength)
      // Two passes settle the shoulder position.
      for (let pass = 0; pass < 2; pass++) solved = this.reach(follow(solved.upper), wrist, hand.elbow, arm.upperLength, arm.lowerLength)
      if (Math.abs(solved.stretch) < 1e-6) solved.wrist = wrist
    }

    const upperTurn = align(arm.upper, arm.hinge, solved.upper, solved.hinge)
    const lowerTurn = align(arm.lower, arm.hinge, solved.lower, solved.hinge)
    const blade = this.turnOf(`clavicle${side}`)

    // Spread the roll of the upper arm along its length, so the shoulder does not wring.
    const relative = blade.clone().invert().multiply(upperTurn)
    const roll = twistAngle(relative, arm.upper)
    const rolled = (share: number) => upperTurn.clone().multiply(spin(arm.upper, -roll * (1 - share)))
    this.set(`shoulder01${side}`, blade.clone().slerp(rolled(0), 0.22))
    this.place(`shoulder01${side}`)
    this.set(`upperarm01${side}`, rolled(0.45))
    this.place(`upperarm01${side}`)
    this.set(`upperarm02${side}`, upperTurn)
    this.place(`upperarm02${side}`)

    // Same for the forearm: it turns progressively from elbow to wrist, like the real one.
    const pronation = twistAngle(lowerTurn.clone().invert().multiply(handTurn), arm.lower)
    this.set(`lowerarm01${side}`, lowerTurn.clone().multiply(spin(arm.lower, pronation * 0.3)))
    this.place(`lowerarm01${side}`)
    this.set(`lowerarm02${side}`, lowerTurn.clone().multiply(spin(arm.lower, pronation * 0.75)))
    this.place(`lowerarm02${side}`)
    this.set(`wrist${side}`, handTurn)
    const wristAt = this.place(`wrist${side}`)
    // Twisting the forearm nudges the wrist a few millimetres off its target; put it back.
    if (solved.wrist) wristAt.copy(solved.wrist)
    this.close(side, handTurn, hand.grip ?? 1, radius, hand.roll ?? 0)

    const straight = lowerTurn.clone().multiply(spin(arm.lower, pronation))
    this.report.stretch[`hand ${side}`] = solved.stretch
    this.report.elbow[side] = solved.upper.angleTo(solved.lower) / DEG
    this.report.forearm[side] = pronation / DEG
    this.report.wrist[side] = straight.angleTo(handTurn) / DEG
  }

  /** Directions of the thumb (along the handle) and palm, square to each other. */
  private aimHand(hand: HandPose, sign: number): { thumb: Vector3; palm: Vector3 } {
    const square = (axis: Vector3, against: Vector3) => axis.clone().addScaledVector(against, -axis.dot(against)).normalize()
    if (!('upper' in hand) || (hand.thumb && hand.palm)) {
      const thumb = hand.thumb!.clone().normalize()
      return { thumb, palm: square(hand.palm!, thumb) }
    }
    const fingers = hand.lower.clone().normalize()
    const thumb = hand.thumb ? square(hand.thumb, fingers) : new Vector3().crossVectors(hand.palm!, fingers).multiplyScalar(sign).normalize()
    const palm = new Vector3().crossVectors(fingers, thumb).multiplyScalar(sign)
    const bend = spin(new Vector3().crossVectors(fingers, palm).normalize(), (hand.flex ?? 0) * DEG)
    return { thumb, palm: palm.applyQuaternion(bend) }
  }

  /** Wrap the fingers around a handle: each bone lies along the tangent to it, wherever the last one ended. */
  private close(side: Side, handTurn: Quaternion, grip: number, radius: number, roll: number): void {
    const arm = this.arm[side]
    const inHand = (forward: number, across: number, out: number) =>
      new Vector3().addScaledVector(arm.fingers, forward).addScaledVector(arm.thumb, across).addScaledVector(arm.palm, out).normalize()
    const pose = (bone: string, closed: Quaternion) => {
      this.set(bone, handTurn.clone().multiply(new Quaternion().slerp(closed, grip)))
      this.place(bone)
    }

    arm.digits.forEach((digit, i) => {
      let toHandle = { forward: GRIP.forward + roll - digit.forward, out: GRIP.palm + radius - digit.out }
      digit.directions.forEach((direction, j) => {
        const distance = Math.hypot(toHandle.forward, toHandle.out)
        const bend = Math.atan2(toHandle.out, toHandle.forward) - Math.asin(Math.min((radius + FINGER) / distance, 1))
        const along = { forward: Math.cos(bend), out: Math.sin(bend) }
        pose(`finger${i + 2}-${j + 1}${side}`, align(direction, arm.thumb, inHand(along.forward, 0, along.out), arm.thumb))
        toHandle = { forward: toHandle.forward - along.forward * digit.lengths[j], out: toHandle.out - along.out * digit.lengths[j] }
      })
    })
    arm.thumbs.forEach((direction, j) => {
      pose(`finger1-${j + 1}${side}`, new Quaternion().setFromUnitVectors(direction, inHand(THUMB[j][0], THUMB[j][1], THUMB[j][2])))
    })
  }

  private solveLeg(side: Side, foot: FootPose, pelvis: Quaternion): void {
    const leg = this.leg[side]
    const up = foot.up ?? Y
    const flat = align(leg.toe, Y, foot.toe, up)
    const lateral = new Vector3().crossVectors(up, foot.toe).normalize()
    const footTurn = spin(lateral, (foot.heel ?? 0) * DEG).multiply(flat)
    const ball = leg.ball.clone().sub(leg.sole).applyQuaternion(flat).add(foot.at)
    const ankle = leg.ankle.clone().sub(leg.ball).applyQuaternion(footTurn).add(ball)

    const hip = this.carried('root', leg.hip)
    const solved = this.reach(hip, ankle, foot.knee, leg.upperLength, leg.lowerLength)
    // The knee bends about the side-to-side axis.
    const upperTurn = align(leg.upper, X, solved.upper, solved.hinge)
    const lowerTurn = align(leg.lower, X, solved.lower, solved.hinge)
    const roll = twistAngle(pelvis.clone().invert().multiply(upperTurn), leg.upper)

    this.set(`upperleg01${side}`, upperTurn.clone().multiply(spin(leg.upper, -roll * 0.5)))
    this.place(`upperleg01${side}`)
    this.set(`upperleg02${side}`, upperTurn)
    this.place(`upperleg02${side}`)
    const ankleTwist = twistAngle(lowerTurn.clone().invert().multiply(footTurn), leg.lower)
    this.set(`lowerleg01${side}`, lowerTurn)
    this.place(`lowerleg01${side}`)
    this.set(`lowerleg02${side}`, lowerTurn.clone().multiply(spin(leg.lower, ankleTwist * 0.4)))
    this.place(`lowerleg02${side}`)
    this.set(`foot${side}`, footTurn)
    const footAt = this.place(`foot${side}`)
    if (Math.abs(solved.stretch) < 1e-6) footAt.copy(ankle)
    this.set(`toes${side}`, flat)
    this.place(`toes${side}`)

    this.report.stretch[`foot ${side}`] = solved.stretch
    this.report.knee[side] = solved.upper.angleTo(solved.lower) / DEG
  }

  /** Two-bone reach: bend the middle joint towards `pole` so the end lands on `target`. */
  private reach(from: Vector3, target: Vector3, pole: Vector3, a: number, b: number) {
    const line = target.clone().sub(from)
    const wanted = line.length()
    const distance = clamp(wanted, Math.abs(a - b) + 0.02, (a + b) * 0.9985)
    line.normalize()
    const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize()
    const along = (a * a - b * b + distance * distance) / (2 * distance)
    const out = Math.sqrt(Math.max(a * a - along * along, 0))
    const upper = line.clone().multiplyScalar(along).addScaledVector(side, out)
    const lower = line.clone().multiplyScalar(distance).sub(upper)
    return {
      upper: upper.normalize(),
      lower: lower.normalize(),
      hinge: new Vector3().crossVectors(side, line).normalize(),
      stretch: wanted - distance,
    }
  }

  private write(): void {
    const inverse = new Quaternion()
    this.names.forEach((name, i) => {
      const bone = this.athlete.bones.get(name)!
      const p = this.parent[i]
      if (p < 0) {
        bone.position.copy(this.position[i])
        bone.quaternion.copy(this.rotation[i])
      } else {
        inverse.copy(this.rotation[p]).invert()
        bone.position.copy(this.position[i]).sub(this.position[p]).applyQuaternion(inverse)
        bone.quaternion.copy(inverse.multiply(this.rotation[i]))
      }
    })
  }
}
