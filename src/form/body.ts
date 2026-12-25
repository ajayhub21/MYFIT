import type { Sight, Spot } from './tracker'

export type BodySide = 'L' | 'R'

/** Indexes of the tracker's body points. L and R are the person's own left and right. */
const POINTS = {
  nose: 0,
  earL: 7,
  earR: 8,
  shoulderL: 11,
  shoulderR: 12,
  elbowL: 13,
  elbowR: 14,
  wristL: 15,
  wristR: 16,
  hipL: 23,
  hipR: 24,
  kneeL: 25,
  kneeR: 26,
  ankleL: 27,
  ankleR: 28,
  heelL: 29,
  heelR: 30,
  toeL: 31,
  toeR: 32,
} as const
export type PointName = keyof typeof POINTS
export type JointName = 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle'
export const pointIndex = (name: PointName): number => POINTS[name]

export type Body = readonly Spot[]
type Place = Pick<Spot, 'x' | 'y'>

export const point = (body: Body, joint: JointName, side: BodySide): Spot => body[POINTS[`${joint}${side}`]]
export const between = (body: Body, joint: JointName): Place => {
  const [a, b] = [point(body, joint, 'L'), point(body, joint, 'R')]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
export const nose = (body: Body): Spot => body[POINTS.nose]
export const distance = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.y - b.y)

const DEGREES = 180 / Math.PI

/** The angle at `b` between `a` and `c` in the picture, 0 to 180. Straight limbs give 180. */
export function angleAt(a: Place, b: Place, c: Place): number {
  const angle = Math.abs(Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x)) * DEGREES
  return angle > 180 ? 360 - angle : angle
}

/** How far the line from `from` to `to` is from pointing straight up in the picture, 0 to 180. */
export const fromUpright = (from: Place, to: Place): number => Math.abs(direction(from, to))

/** The way a line points in the picture: 0 straight up, positive to the right, -180 to 180. */
export const direction = (from: Place, to: Place): number => Math.atan2(to.x - from.x, from.y - to.y) * DEGREES

/** Which way the person faces: 0 towards the camera, 90 sideways, 180 away from it. */
export function facing(sight: Sight): number {
  const [left, right] = [point(sight.space, 'shoulder', 'L'), point(sight.space, 'shoulder', 'R')]
  // The left shoulder is on the right of the picture when someone faces the camera.
  return Math.abs(Math.atan2(left.z - right.z, left.x - right.x)) * DEGREES
}
