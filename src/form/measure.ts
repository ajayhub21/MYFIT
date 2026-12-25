import { angleAt, between, type Body, type BodySide, direction, distance, fromUpright, type JointName, nose, point } from './body'

/** One moment of the set, with everything needed to measure it. */
export interface Frame {
  /** Seconds into the video. */
  at: number
  body: Body
  /** The arm or leg being judged. */
  side: BodySide
  /** Typical lengths in the picture, so distances compare however far away the phone stands. */
  size: Size
}

export interface Size {
  /** Shoulder to wrist along the arm. */
  arm: number
  thigh: number
  /** From shoulder to shoulder. */
  shoulders: number
}

export type Measure = (frame: Frame) => number

const at = (joint: JointName) => (frame: Frame) => point(frame.body, joint, frame.side)
const [shoulder, elbowAt, wrist, hipAt, kneeAt, ankle] = (['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'] as const).map(at)

/* Angles in the picture, in degrees. They hold up best: from the right spot they are within 3 to 10 degrees. */

/** 180 is a straight arm. */
export const elbow: Measure = (f) => angleAt(shoulder(f), elbowAt(f), wrist(f))
/** 180 is a straight leg. */
export const knee: Measure = (f) => angleAt(hipAt(f), kneeAt(f), ankle(f))
/** 180 is a straight body. */
export const hip: Measure = (f) => angleAt(shoulder(f), hipAt(f), kneeAt(f))
/** Upper body away from upright. */
export const trunk: Measure = (f) => fromUpright(between(f.body, 'hip'), between(f.body, 'shoulder'))
/** Which way the upper body points, for seeing it swing. Taken at the head, because shoulder blades move in every pull. */
export const sway: Measure = (f) => direction(between(f.body, 'hip'), nose(f.body))
/** Upper arm: 0 hanging down, 90 level with the floor, 180 pointing up. */
export const upperArm: Measure = (f) => 180 - fromUpright(shoulder(f), elbowAt(f))
/** Which way the upper arm hangs, for seeing the elbow travel. */
export const armSwing: Measure = (f) => direction(elbowAt(f), shoulder(f))
/** Forearm away from pointing straight up. */
export const forearm: Measure = (f) => fromUpright(elbowAt(f), wrist(f))

/* Heights and distances, as a share of the body. */

/** Hand above the shoulder, in arm lengths. */
export const handHeight: Measure = (f) => (shoulder(f).y - wrist(f).y) / f.size.arm
/** Hand above the elbow, in arm lengths. */
export const handOverElbow: Measure = (f) => (elbowAt(f).y - wrist(f).y) / f.size.arm
/** Hip above the knee, in thigh lengths: 1 standing, 0 when the hips are level with the knees. */
export const hipOverKnee: Measure = (f) => (kneeAt(f).y - hipAt(f).y) / f.size.thigh
/** Shoulders above the hips, in arm lengths: about 0.9 standing tall, 0 when bent over level with the floor. */
export const chestHeight: Measure = (f) => (between(f.body, 'hip').y - between(f.body, 'shoulder').y) / f.size.arm
/** Hand away from the line between shoulder and hip, in arm lengths. */
export const handToBody: Measure = (f) => {
  const [top, low, hand] = [shoulder(f), hipAt(f), wrist(f)]
  return Math.abs((low.x - top.x) * (hand.y - top.y) - (low.y - top.y) * (hand.x - top.x)) / distance(top, low) / f.size.arm
}
/** Gap between the hands, in shoulder widths. */
export const handGap: Measure = (f) => distance(point(f.body, 'wrist', 'L'), point(f.body, 'wrist', 'R')) / f.size.shoulders
/** Gap between the knees compared with the feet. Falls when the knees cave in. */
export const kneeGap: Measure = (f) => Math.abs(point(f.body, 'knee', 'L').x - point(f.body, 'knee', 'R').x) / Math.max(Math.abs(point(f.body, 'ankle', 'L').x - point(f.body, 'ankle', 'R').x), 0.01)
/** Difference in height between the hands, in arm lengths. */
export const unevenHands: Measure = (f) => Math.abs(point(f.body, 'wrist', 'L').y - point(f.body, 'wrist', 'R').y) / f.size.arm
/** Difference between the angles of the upper arms. */
export const unevenArms: Measure = (f) => Math.abs(upperArm({ ...f, side: 'L' }) - upperArm({ ...f, side: 'R' }))

/** Usual length of each limb as a share of body height. Only roughly right for any one person. */
const LIMBS: readonly (readonly [JointName, JointName, number])[] = [
  ['shoulder', 'hip', 0.26],
  ['hip', 'knee', 0.24],
  ['knee', 'ankle', 0.24],
  ['shoulder', 'elbow', 0.16],
  ['elbow', 'wrist', 0.14],
]

const limb = (body: Body, side: BodySide, from: JointName, to: JointName) => distance(point(body, from, side), point(body, to, side))
const share = (values: readonly number[], part: number) => [...values].sort((a, b) => a - b)[Math.round((values.length - 1) * part)] ?? 0

/**
 * How tall the person would stand in the picture at every moment, taken from the limb that points
 * least towards the camera. It shrinks as someone walks away from the phone.
 */
export function heightsOf(bodies: readonly Body[], times: readonly number[]): number[] {
  const tallest = (body: Body, side: BodySide) => Math.max(...LIMBS.map(([from, to, part]) => limb(body, side, from, to) / part))
  const now = bodies.map((body) => (tallest(body, 'L') + tallest(body, 'R')) / 2)
  return times.map((time) => Math.max(share(now.filter((_, i) => Math.abs(times[i] - time) <= 1.5), 0.8), 0.001))
}

/** The person's own lengths in the picture at every moment. */
export function sizesOf(bodies: readonly Body[], heights: readonly number[], side: BodySide): Size[] {
  const part = (length: (body: Body) => number) => share(bodies.map((body, i) => length(body) / heights[i]), 0.9)
  const parts = {
    arm: part((body) => limb(body, side, 'shoulder', 'elbow') + limb(body, side, 'elbow', 'wrist')),
    thigh: part((body) => limb(body, side, 'hip', 'knee')),
    shoulders: part((body) => distance(point(body, 'shoulder', 'L'), point(body, 'shoulder', 'R'))),
  }
  return heights.map((height) => ({ arm: parts.arm * height, thigh: parts.thigh * height, shoulders: Math.max(parts.shoulders * height, 0.001) }))
}
