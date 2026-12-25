import { Vector3 } from 'three'
import { type Angles, type ArmReach, DEG, type FootPose, type Pose, type Side, SOLE } from './rig'

/** Shared building blocks for the exercise demonstrations. */

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const mixV = (a: Vector3, b: Vector3, k: number) => a.clone().lerp(b, k)

/** The athlete's own measurements, taken from the model (see `npm run athlete -- --measure`). */
export const BODY = {
  /** Hip joints above the floor when standing tall in trainers. */
  hipHeight: 0.946,
  /** Shoulder joint from the midpoint of the hips, in the body's own axes. */
  shoulder: { x: 0.214, up: 0.452, front: 0.025 },
  upperArm: 0.255,
  /** Elbow to the centre of a gripped handle, wrist straight. */
  forearm: 0.375,
  thigh: 0.421,
  shin: 0.443,
  hip: 0.108,
  /** Ankle joint from the middle of the sole: height without the trainers, and distance behind. */
  ankle: { up: 0.072, back: 0.055 },
  /** Centre of the hips to the skin of the back, slightly pressed into a pad. */
  backDepth: 0.077,
  /** Centre of the hips to the underside when seated. */
  seatDepth: 0.092,
  /** Centre of the hips to the front of the body when lying face down. */
  frontDepth: 0.118,
}

/** Build a left and right pose from one description; `s` is +1 for the left side and -1 for the right. */
export const both = <T>(make: (s: 1 | -1) => T): Record<Side, T> => ({ L: make(1), R: make(-1) })

/** A point on an arc: `angle` degrees from straight down, swinging towards `towards`. */
export function swing(centre: Vector3, radius: number, angle: number, towards: Vector3): Vector3 {
  return centre
    .clone()
    .addScaledVector(v(0, -1, 0), Math.cos(angle * DEG) * radius)
    .addScaledVector(towards.clone().normalize(), Math.sin(angle * DEG) * radius)
}

/** Feet flat on the floor. `apart` is from the middle to each foot. */
export function stand(apart: number, z = 0.07, toeOut = 8, knee: Vector3 | null = null): Record<Side, FootPose> {
  return both((s) => {
    const toe = v(s * Math.sin(toeOut * DEG), 0, Math.cos(toeOut * DEG))
    return { at: v(s * apart, 0, z), toe, knee: knee ? v(s * knee.x, knee.y, knee.z) : toe.clone() }
  })
}

/**
 * Hips and torso angle for lying back on a pad that rises at `angle` degrees (0 = flat, 90 = upright).
 * `top` and `hinge` are the height and position of the crease between seat and back pad.
 */
export function recline(angle: number, top: number, hinge = 0) {
  const a = angle * DEG
  const along = v(0, Math.sin(a), -Math.cos(a))
  const out = v(0, Math.cos(a), Math.sin(a))
  const up = Math.max((BODY.seatDepth - BODY.backDepth * Math.cos(a)) / Math.max(Math.sin(a), 0.2), 0)
  const hips = v(0, top, hinge).addScaledVector(out, BODY.backDepth).addScaledVector(along, up)
  return {
    hips,
    bend: angle - 90,
    along,
    out,
    /** Shoulder joint on side `s`. */
    shoulder: (s: number) => hips.clone().addScaledVector(along, BODY.shoulder.up).addScaledVector(out, BODY.shoulder.front).add(v(s * BODY.shoulder.x, 0, 0)),
  }
}

/** Shoulder joint for a torso bent forward by `bend` degrees at the hips. */
export function shoulderAt(hips: Vector3, bend: number, s: number): Vector3 {
  const b = bend * DEG
  const { x, up, front } = BODY.shoulder
  return hips.clone().add(v(s * x, up * Math.cos(b) - front * Math.sin(b), up * Math.sin(b) + front * Math.cos(b)))
}

/**
 * Direction of a limb swinging front to back: 0 = straight down, 90 = forward, 180 = straight up,
 * negative = behind. `out` is how much of it points away from the body, from -1 (across it) to 1.
 */
export function aim(s: number, forward: number, out = 0): Vector3 {
  const rest = Math.sqrt(1 - out * out)
  return v(s * out, -Math.cos(forward * DEG) * rest, Math.sin(forward * DEG) * rest)
}

/** The part of the way from one direction to another, turning at an even rate. */
export function turnTo(from: Vector3, to: Vector3, k: number): Vector3 {
  const [a, b] = [from.clone().normalize(), to.clone().normalize()]
  const angle = a.angleTo(b)
  if (angle < 1e-4) return a
  return a.multiplyScalar(Math.sin((1 - k) * angle)).addScaledVector(b, Math.sin(k * angle)).normalize()
}

/** Forearm direction for an elbow bent by `degrees` towards `side`, whatever way the upper arm points. */
export function bent(upper: Vector3, side: Vector3, degrees: number): Vector3 {
  const along = upper.clone().normalize()
  const across = side.clone().addScaledVector(along, -side.dot(along)).normalize()
  return along.multiplyScalar(Math.cos(degrees * DEG)).addScaledVector(across, Math.sin(degrees * DEG))
}

/** A leg placed by its joints: thigh and shin directions from a hip joint, foot square to the shin. */
export function legTo(hip: Vector3, thigh: Vector3, shin: Vector3, point = 0): FootPose {
  const upper = thigh.clone().normalize()
  const lower = shin.clone().normalize()
  const side = v(1, 0, 0)
  const toe = side.clone().cross(lower).negate()
  const tilt = point * DEG
  const forward = toe.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(lower, Math.sin(tilt)).normalize()
  const up = forward.clone().cross(side).normalize()
  const ankle = hip.clone().addScaledVector(upper, BODY.thigh).addScaledVector(lower, BODY.shin)
  return {
    at: ankle.addScaledVector(up, -BODY.ankle.up - SOLE).addScaledVector(forward, BODY.ankle.back),
    toe: forward,
    up,
    knee: upper.clone().sub(lower),
  }
}

/** Standing with the hips hinged by `bend` degrees, weight over the middle of the feet. */
export function hinge(bend: number, { height = BODY.hipHeight - 0.012, back = 0, apart = 0.13, toeOut = 8, neck = 0.35 } = {}): Pick<Pose, 'hips' | 'pelvis' | 'spine' | 'head' | 'feet'> {
  const spine: Angles = { bend: bend > 30 ? -3 : 0 }
  return { hips: v(0, height, -back), pelvis: { bend }, spine, head: { bend: -bend * neck }, feet: stand(apart, 0.07, toeOut) }
}

/** Seated on a pad with the soles flat on the floor. */
export function sit(top: number, bend: number, { apart = 0.17, foot = 0.47, toeOut = 8 } = {}): Pick<Pose, 'hips' | 'pelvis' | 'head' | 'feet'> {
  return { hips: v(0, top + BODY.seatDepth, 0), pelvis: { bend }, head: { bend: -bend * 0.4 }, feet: stand(apart, foot, toeOut, v(0.15, 0.8, 1)) }
}

/** Hand wrapped around a handle that points across the body, palm facing `palm`. */
export function overhand(s: number, at: Vector3, palm: Vector3, elbow: Vector3): ArmReach {
  return { at, thumb: v(-s, 0, 0), palm, elbow }
}

/** Hand under a handle that points across the body: thumbs out, palms up or forward. */
export function underhand(s: number, at: Vector3, palm: Vector3, elbow: Vector3): ArmReach {
  return { at, thumb: v(s, 0, 0), palm, elbow }
}
