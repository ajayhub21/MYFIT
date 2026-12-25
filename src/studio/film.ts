import { PerspectiveCamera, Vector3 } from 'three'
import { type JointName, pointIndex, type PointName } from '../form/body'
import type { Sight, Spot } from '../form/tracker'
import type { Demo } from '../scene/demo'
import { type Rig, SIDES } from '../scene/rig'
import { DEFAULT_TEMPO, progress, repSeconds } from '../scene/tempo'

/**
 * Development and tests only: films a demonstration the way a phone on a bench would, and reports
 * the body points a perfect tracker would find.
 */
type Points = Partial<Record<PointName, Vector3>>

const JOINTS: Record<JointName, string> = { shoulder: 'upperarm01', elbow: 'lowerarm01', wrist: 'wrist', hip: 'upperleg01', knee: 'lowerleg01', ankle: 'foot' }

export function pointsOf(rig: Rig): Points {
  const points: Points = { nose: rig.joint('head').add(new Vector3(0, 0.05, 0.11).applyQuaternion(rig.turn('head'))) }
  for (const side of SIDES) {
    for (const [joint, bone] of Object.entries(JOINTS) as [JointName, string][]) points[`${joint}${side}`] = rig.joint(`${bone}${side}`)
    points[`toe${side}`] = rig.joint(`toes${side}`)
  }
  return points
}

/** Where a phone has to stand to get these points in the picture, held upright. */
export function phoneFor(points: readonly Vector3[], turn: number, { height = 0.9, aspect = 9 / 16, fov = 62 } = {}): PerspectiveCamera {
  const camera = new PerspectiveCamera(fov, aspect, 0.05, 40)
  const middle = (axis: 'x' | 'y' | 'z') => (Math.min(...points.map((at) => at[axis])) + Math.max(...points.map((at) => at[axis]))) / 2
  const centre = new Vector3(middle('x'), middle('y'), middle('z'))
  const angle = (turn * Math.PI) / 180
  const probe = new Vector3()
  const inside = (at: Vector3) => {
    const { x, y, z } = probe.copy(at).project(camera)
    return Math.abs(x) < 0.86 && Math.abs(y) < 0.86 && z < 1
  }
  for (let distance = 1.2; distance < 9; distance += 0.15) {
    camera.position.set(centre.x + Math.sin(angle) * distance, height, centre.z + Math.cos(angle) * distance)
    camera.lookAt(centre)
    camera.updateMatrixWorld()
    if (points.every(inside)) break
  }
  return camera
}

const hidden = (): Spot => ({ x: 0, y: 0, z: 0, seen: 0 })

export function seenBy(camera: PerspectiveCamera, points: Points, at: number): Sight {
  const flat = Array.from({ length: 33 }, hidden)
  const space = Array.from({ length: 33 }, hidden)
  const inCamera = (point: Vector3) => point.clone().applyMatrix4(camera.matrixWorldInverse)
  const centre = inCamera(points.hipL!).add(inCamera(points.hipR!)).multiplyScalar(0.5)
  for (const [name, point] of Object.entries(points) as [PointName, Vector3][]) {
    const local = inCamera(point).sub(centre)
    space[pointIndex(name)] = { x: local.x, y: -local.y, z: -local.z, seen: 1 }
    const picture = point.clone().project(camera)
    flat[pointIndex(name)] = { x: ((picture.x + 1) / 2) * camera.aspect, y: (1 - picture.y) / 2, z: 0, seen: 1 }
  }
  return { at, flat, space }
}

/** The moment of the exercise at a time: which repetition, and how far through it. */
export function momentOf(demo: Demo, seconds: number): { k: number; repetition: number } {
  const tempo = { ...DEFAULT_TEMPO, ...demo.tempo }
  const length = repSeconds(tempo)
  return { k: progress(tempo, seconds % length), repetition: Math.floor(seconds / length) % (demo.sides ?? 1) }
}
export const setSeconds = (demo: Demo, reps: number) => repSeconds({ ...DEFAULT_TEMPO, ...demo.tempo }) * reps

/** The body at every moment of a set, in the room. */
export interface Performance {
  fps: number
  moments: Points[]
}

export function perform(demo: Demo, rig: Rig, { reps = 3, fps = 10 } = {}): Performance {
  const scenery = demo.build()
  // Every repetition is the same, so one round is enough.
  const round = Math.round(setSeconds(demo, demo.sides ?? 1) * fps)
  const first = Array.from({ length: round }, (_, i) => {
    const { k, repetition } = momentOf(demo, i / fps)
    rig.apply(scenery.pose(k, repetition))
    return pointsOf(rig)
  })
  return { fps, moments: Array.from({ length: Math.round((round * reps) / (demo.sides ?? 1)) }, (_, i) => first[i % round]) }
}

/** Walks from the phone to the spot before the set, and back afterwards. */
export function walkUp(set: Performance, walking: Demo, rig: Rig, phone: PerspectiveCamera, seconds: number): Performance {
  const scenery = walking.build()
  const steps = Array.from({ length: Math.round(seconds * set.fps) }, (_, i) => {
    rig.apply(scenery.pose((i / set.fps / (walking.cycle ?? 1)) % 1, 0))
    const offset = phone.position.clone().setY(0).multiplyScalar(0.65 * (1 - i / set.fps / seconds))
    return Object.fromEntries(Object.entries(pointsOf(rig)).map(([name, at]) => [name, at.add(offset)])) as Points
  })
  return { fps: set.fps, moments: [...steps, ...set.moments, ...[...steps].reverse()] }
}

/** The places the body reaches, to frame the picture. Every third moment is enough. */
export const reachOf = ({ moments }: Performance): Vector3[] =>
  [...new Set(moments)].filter((_, i) => i % 3 === 0).flatMap((points) => [...Object.values(points), points.nose!.clone().add(new Vector3(0, 0.14, 0))])

/** Smooth, repeatable trembling. */
const tremble = (seed: number, at: number) => Math.sin(at * 7.3 + seed * 12.9898) * 0.6 + Math.sin(at * 17.1 + seed * 78.233) * 0.4

/** `noise` is how much the tracked points tremble, as a share of the picture height. */
export function film({ moments, fps }: Performance, phone: PerspectiveCamera, noise = 0): Sight[] {
  return moments.map((points, i) => {
    const at = i / fps
    const sight = seenBy(phone, points, at)
    sight.flat.forEach((spot, j) => {
      spot.x += tremble(j, at) * noise
      spot.y += tremble(j + 40, at) * noise
    })
    return sight
  })
}
