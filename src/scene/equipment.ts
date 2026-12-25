import {
  BufferGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { DEG } from './rig'

/** Gym equipment built from simple parts, in metres and to real sizes. */

const metal = (color: string, roughness: number, metalness = 0.85) =>
  new MeshStandardMaterial({ color, roughness, metalness })
const matte = (color: string, roughness = 0.75) => new MeshStandardMaterial({ color, roughness, metalness: 0.05 })

export const materials = {
  steel: metal('#c3ccd6', 0.28),
  frame: metal('#5d7288', 0.5, 0.45),
  pad: matte('#1b3a55', 0.62),
  rubber: matte('#1a222c', 0.7),
  plate: metal('#2a3643', 0.55, 0.35),
  accent: matte('#5fe0cf', 0.5),
  rope: matte('#2f3b49', 0.95),
  cable: metal('#d5dde6', 0.4, 0.6),
}

const Y = new Vector3(0, 1, 0)

export function mesh(geometry: BufferGeometry, material: Material): Mesh {
  const out = new Mesh(geometry, material)
  out.castShadow = true
  out.receiveShadow = true
  return out
}

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** A round bar between two points. */
export function rod(from: Vector3, to: Vector3, radius: number, material: Material = materials.frame, sides = 20): Mesh {
  const out = mesh(new CylinderGeometry(radius, radius, 1, sides), material)
  stretch(out, from, to)
  return out
}

/** Moves a unit-length rod so that it spans two points. Used for cables, which change length. */
export function stretch(target: Object3D, from: Vector3, to: Vector3): void {
  const line = to.clone().sub(from)
  target.position.copy(from).addScaledVector(line, 0.5)
  target.scale.set(1, Math.max(line.length(), 1e-4), 1)
  target.quaternion.setFromUnitVectors(Y, line.normalize())
}

/** Upholstered pad: width (x), thickness (y), length (z), with its top surface at the origin. */
export function pad(width: number, length: number, thickness = 0.065, material: Material = materials.pad): Group {
  const out = new Group()
  const cushion = mesh(new RoundedBoxGeometry(width, thickness, length, 4, 0.02), material)
  cushion.position.y = -thickness / 2
  out.add(cushion)
  const board = mesh(new RoundedBoxGeometry(width * 0.9, 0.02, length * 0.96, 2, 0.006), materials.frame)
  board.position.y = -thickness - 0.008
  out.add(board)
  return out
}

export function box(w: number, h: number, d: number, material: Material, x = 0, y = 0, z = 0, radius = 0.008): Mesh {
  const out = mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)), material)
  out.position.set(x, y, z)
  return out
}

/** Weight plate lying in the yz plane, centred on x. */
function plate(radius: number, thickness: number): Group {
  const out = new Group()
  const disc = mesh(new CylinderGeometry(radius, radius, thickness, 48), materials.plate)
  const rim = mesh(new TorusGeometry(radius - 0.012, 0.012, 10, 48), materials.rubber)
  const face = mesh(new TorusGeometry(radius * 0.62, 0.005, 8, 48), materials.steel)
  const hub = mesh(new CylinderGeometry(0.045, 0.045, thickness + 0.006, 28), materials.steel)
  disc.rotation.z = hub.rotation.z = Math.PI / 2
  rim.rotation.y = face.rotation.y = Math.PI / 2
  face.scale.z = (thickness + 0.004) / 0.01
  rim.scale.z = thickness / 0.024
  out.add(disc, rim, face, hub)
  return out
}

/** Olympic-style bar along x with plates, centred on the origin. */
export function barbell({ radius = 0.19, pairs = 1, length = 1.96, collar = 0.655 } = {}): Group {
  const out = new Group()
  out.add(rod(v(-collar, 0, 0), v(collar, 0, 0), 0.014, materials.steel))
  for (const side of [-1, 1]) {
    out.add(rod(v(side * collar, 0, 0), v((side * length) / 2, 0, 0), 0.025, materials.steel))
    out.add(rod(v(side * (collar - 0.012), 0, 0), v(side * (collar + 0.018), 0, 0), 0.036, materials.steel))
    let x = collar + 0.02
    for (let i = 0; i < pairs; i++) {
      const thickness = i === 0 ? 0.045 : 0.03
      const disc = plate(i === 0 ? radius : radius * 0.72, thickness)
      disc.position.x = side * (x + thickness / 2)
      out.add(disc)
      x += thickness + 0.003
    }
    out.add(rod(v(side * x, 0, 0), v(side * (x + 0.03), 0, 0), 0.034, materials.accent))
  }
  return out
}

/** Short bar with an EZ bend, along x. The two grips sit at x = +-0.18 and tilt by EZ_TILT. */
export const EZ_TILT = 22
export function ezBar({ radius = 0.13 } = {}): Group {
  const out = new Group()
  const rise = Math.tan(EZ_TILT * DEG) * 0.07
  for (const s of [-1, 1]) {
    const points = [v(0, -rise, 0), v(s * 0.11, -rise, 0), v(s * 0.25, rise, 0), v(s * 0.31, 0, 0), v(s * 0.42, 0, 0)]
    for (let i = 0; i < points.length - 1; i++) {
      out.add(rod(points[i], points[i + 1], 0.0135, materials.steel))
      const joint = mesh(new SphereGeometry(0.0135, 14, 10), materials.steel)
      joint.position.copy(points[i + 1])
      out.add(joint)
    }
    out.add(rod(v(s * 0.4, 0, 0), v(s * 0.6, 0, 0), 0.024, materials.steel))
    const disc = plate(radius, 0.034)
    disc.position.x = s * 0.44
    out.add(disc, rod(v(s * 0.462, 0, 0), v(s * 0.49, 0, 0), 0.033, materials.accent))
  }
  return out
}

/** Hex dumbbell with its handle along x, centred on the origin. */
export function dumbbell(size = 0.056): Group {
  const out = new Group()
  out.add(rod(v(-0.075, 0, 0), v(0.075, 0, 0), 0.0155, materials.steel))
  for (const side of [-1, 1]) {
    const head = mesh(new CylinderGeometry(size, size, size * 1.35, 6), materials.rubber)
    head.rotation.set(0, 0, Math.PI / 2)
    head.position.x = side * (0.07 + size * 0.675)
    const chamfer = mesh(new CylinderGeometry(size * 0.72, size, size * 0.3, 6), materials.rubber)
    chamfer.rotation.z = -side * (Math.PI / 2)
    chamfer.position.x = side * (0.07 + size * 1.5)
    const ring = mesh(new CylinderGeometry(size * 0.52, size * 0.52, 0.004, 28), materials.accent)
    ring.rotation.z = Math.PI / 2
    ring.position.x = side * (0.07 + size * 1.66)
    out.add(head, chamfer, ring)
  }
  return out
}

/** Points an object's x axis along `axis`, and its y axis as close to `up` as possible. */
export function orient(target: Object3D, axis: Vector3, up: Vector3): void {
  const x = axis.clone().normalize()
  const z = new Vector3().crossVectors(x, up).normalize()
  const y = new Vector3().crossVectors(z, x)
  const quaternion = new Quaternion().setFromUnitVectors(v(1, 0, 0), x)
  const turned = Y.clone().applyQuaternion(quaternion)
  const angle = Math.atan2(turned.clone().cross(y).dot(x), turned.dot(y))
  target.quaternion.copy(new Quaternion().setFromAxisAngle(x, angle).multiply(quaternion))
}

// ---------------------------------------------------------------------------------------------------
// Benches
// ---------------------------------------------------------------------------------------------------

function foot(z: number, width = 0.44): Mesh {
  return box(width, 0.045, 0.07, materials.frame, 0, 0.0225, z)
}

/** Flat bench along z. `top` is the height of the pad. */
export function flatBench({ top = 0.44, from = -0.52, to = 0.62, width = 0.28 } = {}): Group {
  const out = new Group()
  const middle = (from + to) / 2
  const cushion = pad(width, to - from)
  cushion.position.set(0, top, middle)
  out.add(cushion, foot(from + 0.14), foot(to - 0.14))
  out.add(box(0.06, 0.05, to - from - 0.2, materials.frame, 0, top - 0.115, middle))
  for (const z of [from + 0.14, to - 0.14]) out.add(rod(v(0, 0.03, z), v(0, top - 0.1, z), 0.026))
  return out
}

/**
 * Adjustable bench. The seat and back meet at `hinge` (z); the back rises towards -z at `angle`
 * degrees from level. A negative angle makes a decline bench, whose back slopes down.
 */
export function inclineBench({ angle = 45, top = 0.44, hinge = 0, seatTilt = 0, back = 0.86, seat = 0.36, width = 0.29 } = {}): Group {
  const out = new Group()
  const rest = pad(width, back)
  const arm = new Group()
  rest.position.set(0, 0, -back / 2 - 0.02)
  arm.add(rest)
  arm.position.set(0, top, hinge)
  arm.rotation.x = angle * DEG
  out.add(arm)
  const chair = new Group()
  const cushion = pad(width, seat)
  cushion.position.set(0, 0, seat / 2 + 0.005)
  chair.add(cushion)
  chair.position.set(0, top, hinge)
  chair.rotation.x = -seatTilt * DEG
  out.add(chair)
  const reach = Math.cos(angle * DEG) * back * 0.55
  const lift = Math.sin(angle * DEG) * back * 0.55
  const rear = Math.min(-0.42, -reach - 0.05)
  out.add(box(0.06, 0.05, seat + 0.24 - rear, materials.frame, 0, 0.075, hinge + (seat + 0.04 + rear) / 2))
  out.add(foot(hinge + seat + 0.06, 0.4), foot(hinge + rear - 0.06, 0.5))
  out.add(rod(v(0, 0.08, hinge + seat * 0.55), v(0, top - 0.09, hinge + seat * 0.45), 0.028))
  out.add(rod(v(0, 0.08, hinge + rear + 0.04), v(0, top + lift - 0.09, hinge - reach + 0.05 * Math.sin(angle * DEG)), 0.024))
  return out
}

/** Two uprights with hooks that hold the bar at `height`, behind the lifter's head. */
export function uprights({ height, z, x = 0.54, tall = height + 0.12 }: { height: number; z: number; x?: number; tall?: number }): Group {
  const out = new Group()
  for (const side of [-1, 1]) {
    out.add(box(0.055, tall, 0.055, materials.frame, side * x, tall / 2, z - 0.05))
    out.add(box(0.06, 0.045, 0.46, materials.frame, side * x, 0.0225, z + 0.06))
    out.add(box(0.05, 0.016, 0.075, materials.steel, side * x, height - 0.03, z + 0.005))
    out.add(box(0.05, 0.05, 0.014, materials.steel, side * x, height - 0.01, z + 0.04))
  }
  out.add(box(x * 2, 0.045, 0.045, materials.frame, 0, 0.16, z - 0.05))
  return out
}

// ---------------------------------------------------------------------------------------------------
// Cables
// ---------------------------------------------------------------------------------------------------

export interface CableMachine {
  root: Group
  /** Where the cable leaves the machine. */
  pulley: Vector3
  /** Run the cable to an attachment and lift the stack by however much cable has been pulled out. */
  pull(to: Vector3): void
}

/** Weight stack between two rails, with moving plates. `at` is the floor position. */
function stack(at: Vector3, height: number, turn = 0) {
  const root = new Group()
  root.position.copy(at)
  root.rotation.y = turn
  const moving = new Group()
  for (let i = 0; i < 12; i++) {
    const slab = box(0.27, 0.034, 0.12, materials.plate, 0, 0.1 + i * 0.038, 0, 0.004)
    if (i >= 6) moving.add(slab)
    else root.add(slab)
  }
  moving.add(rod(v(0, 0.3, 0), v(0, 0.62, 0), 0.009, materials.steel))
  moving.add(box(0.05, 0.016, 0.02, materials.accent, 0.1, 0.1 + 6 * 0.038, 0.065, 0.004))
  root.add(moving)
  for (const x of [-0.105, 0.105]) root.add(rod(v(x, 0.03, 0), v(x, height - 0.03, 0), 0.008, materials.steel, 12))
  for (const x of [-0.19, 0.19]) root.add(box(0.05, height, 0.075, materials.frame, x, height / 2, 0))
  root.add(box(0.43, 0.05, 0.09, materials.frame, 0, height - 0.025, 0))
  root.add(box(0.48, 0.04, 0.42, materials.frame, 0, 0.02, 0))
  return { root, lift: (amount: number) => (moving.position.y = Math.max(0, Math.min(amount, height - 0.75))) }
}

function wheel(at: Vector3, axis: 'x' | 'z' = 'x'): Group {
  const out = new Group()
  const disc = mesh(new CylinderGeometry(0.05, 0.05, 0.022, 28), materials.rubber)
  const hub = mesh(new CylinderGeometry(0.016, 0.016, 0.034, 16), materials.steel)
  if (axis === 'x') disc.rotation.z = hub.rotation.z = Math.PI / 2
  else disc.rotation.x = hub.rotation.x = Math.PI / 2
  out.add(disc, hub)
  out.position.copy(at)
  return out
}

/**
 * Cable tower on the floor at (`x`, `z`), turned to face the athlete unless told otherwise. The
 * pulley sits at `height`, pushed out from the tower on a boom.
 */
export function cableMachine({ x = 0, z, height, tall = 2.15, boom = 0.16, facing = v(0, 0, z >= 0 ? -1 : 1), rest }: { x?: number; z: number; height: number; tall?: number; boom?: number; facing?: Vector3; rest: Vector3 }): CableMachine {
  const root = new Group()
  const base = v(x, 0, z)
  const turn = Math.atan2(facing.x, facing.z)
  const tower = stack(base, tall, turn)
  root.add(tower.root)
  const high = height > 1.3
  const pulley = base.clone().addScaledVector(facing, boom).setY(height)
  root.add(wheel(pulley.clone().add(v(0, high ? 0.05 : -0.05, 0)), facing.z ? 'x' : 'z'))
  const arm = box(0.05, 0.05, boom + 0.06, materials.frame)
  arm.position.copy(base).addScaledVector(facing, boom / 2).setY(Math.min(Math.max(high ? height + 0.1 : height - 0.1, 0.08), tall - 0.03))
  arm.rotation.y = turn
  root.add(arm)
  const line = rod(pulley, rest, 0.0045, materials.cable, 10)
  root.add(line)
  const free = pulley.distanceTo(rest)
  return {
    root,
    pulley,
    pull(to) {
      stretch(line, pulley, to)
      tower.lift((pulley.distanceTo(to) - free) * 0.7)
    },
  }
}

/** Length of rope between the end of the cable and the middle of the grip. */
const ROPE = 0.27

/** Where the end of the cable hangs when a rope runs from it to both hands. */
export function ropeEnd(pulley: Vector3, hands: Vector3[]): Vector3 {
  const middle = hands.reduce((sum, hand) => sum.add(hand), new Vector3()).divideScalar(hands.length)
  const half = middle.distanceTo(hands[0])
  return middle.addScaledVector(pulley.clone().sub(middle).normalize(), Math.sqrt(Math.max(ROPE * ROPE - half * half, 0.01)))
}

/** Rope with two strands that run from the cable through each hand to a rubber stopper. */
export function rope() {
  const root = new Group()
  const strands = [0, 1].map(() => {
    const strand = mesh(new CylinderGeometry(0.0125, 0.0125, 1, 14), materials.rope)
    const tail = mesh(new CylinderGeometry(0.0125, 0.0125, 1, 14), materials.rope)
    const knot = mesh(new SphereGeometry(0.0125, 14, 10), materials.rope)
    const stop = mesh(new CylinderGeometry(0.026, 0.022, 0.034, 20), materials.rubber)
    root.add(strand, tail, knot, stop)
    return { strand, tail, knot, stop }
  })
  const clip = mesh(new TorusGeometry(0.016, 0.005, 10, 20), materials.steel)
  root.add(clip)
  return {
    root,
    /** Re-lay the rope. `beyond` is the way each free end leaves the hand. */
    lay(from: Vector3, hands: { at: Vector3; beyond: Vector3 }[]) {
      clip.position.copy(from)
      hands.forEach(({ at, beyond }, i) => {
        const { strand, tail, knot, stop } = strands[i]
        const end = at.clone().addScaledVector(beyond, 0.066)
        stretch(strand, from, at)
        stretch(tail, at, end)
        knot.position.copy(at)
        stop.position.copy(end)
        stop.quaternion.setFromUnitVectors(Y, beyond)
      })
    },
  }
}

/** Straight bar for pushdowns, hung from its middle. Along x, centred on the grip line. */
export function cableBar(length = 0.46): Group {
  const out = new Group()
  out.add(rod(v(-length / 2, 0, 0), v(length / 2, 0, 0), 0.014, materials.steel))
  for (const s of [-1, 1]) {
    out.add(rod(v((s * length) / 2, 0, 0), v(s * (length / 2 + 0.012), 0, 0), 0.021, materials.rubber))
    out.add(rod(v(s * 0.03, 0.008, 0), v(0, 0.055, 0), 0.006, materials.steel))
  }
  return out
}

/** Wide lat bar whose ends slope down. Along x; the straight middle is at the origin. */
export const LAT_BAR = { half: 0.3, drop: 0.09, end: 0.6 }
export function latBar(): Group {
  const out = new Group()
  const { half, drop, end } = LAT_BAR
  out.add(rod(v(-half, 0, 0), v(half, 0, 0), 0.0135, materials.steel))
  for (const s of [-1, 1]) {
    const elbow = mesh(new SphereGeometry(0.0135, 14, 10), materials.steel)
    elbow.position.set(s * half, 0, 0)
    out.add(elbow, rod(v(s * half, 0, 0), v(s * end, -drop, 0), 0.0135, materials.steel))
    out.add(rod(v(s * (end - 0.13), -drop * 0.57, 0), v(s * end, -drop, 0), 0.0175, materials.rubber))
    out.add(rod(v(s * 0.035, 0.008, 0), v(0, 0.06, 0), 0.006, materials.steel))
  }
  return out
}

/** Close-grip V handle: two parallel grips along z, 0.1 m apart, joined to a clip at +y. */
export function vHandle(): Group {
  const out = new Group()
  for (const s of [-1, 1]) {
    out.add(rod(v(s * 0.05, 0, -0.065), v(s * 0.05, 0, 0.065), 0.0155, materials.rubber))
    out.add(rod(v(s * 0.05, 0, -0.065), v(0, 0.12, 0), 0.007, materials.steel))
    out.add(rod(v(s * 0.05, 0, 0.065), v(0, 0.12, 0), 0.007, materials.steel))
  }
  return out
}

/** Single stirrup handle: grip along x at the origin, clip at +y. */
export function stirrup(): Group {
  const out = new Group()
  out.add(rod(v(-0.06, 0, 0), v(0.06, 0, 0), 0.0155, materials.rubber))
  for (const s of [-1, 1]) out.add(rod(v(s * 0.06, 0, 0), v(0, 0.12, 0), 0.006, materials.rope))
  return out
}

/** Foam roller along x. */
export function roller(width: number, radius = 0.055): Group {
  const out = new Group()
  out.add(rod(v(-width / 2, 0, 0), v(width / 2, 0, 0), radius, materials.pad, 28))
  for (const s of [-1, 1]) out.add(rod(v((s * width) / 2, 0, 0), v(s * (width / 2 + 0.015), 0, 0), radius * 0.45, materials.steel))
  return out
}

// ---------------------------------------------------------------------------------------------------
// Machines
// ---------------------------------------------------------------------------------------------------

/** Seat on a post. `z` is the middle of the pad. */
export function stool({ top, z = 0, width = 0.32, length = 0.34 }: { top: number; z?: number; width?: number; length?: number }): Group {
  const out = new Group()
  const cushion = pad(width, length)
  cushion.position.set(0, top, z)
  out.add(cushion, rod(v(0, 0.03, z), v(0, top - 0.08, z), 0.03))
  return out
}

/** Pulldown station: overhead pulley, seat and rollers that hold the thighs down. */
export function pulldownStation(top: number, rest: Vector3) {
  const machine = cableMachine({ z: 0.98, height: 2.16, tall: 2.32, boom: 0.86, rest })
  const { root } = machine
  root.add(stool({ top, z: 0.02 }))
  root.add(box(0.07, 0.05, 1.0, materials.frame, 0, 0.03, 0.42))
  const hold = roller(0.46, 0.052)
  hold.position.set(0, top + 0.195, 0.29)
  root.add(hold)
  root.add(rod(v(0, 0.05, 0.5), v(0, top + 0.2, 0.44), 0.026), rod(v(0, top + 0.195, 0.44), v(0, top + 0.195, 0.29), 0.018))
  return machine
}

/** Low row: long seat, angled foot plates and a pulley at waist height. */
export function rowStation({ top, foot, rest }: { top: number; foot: { at: Vector3; up: Vector3; toe: Vector3 }; rest: Vector3 }) {
  const machine = cableMachine({ z: 1.5, height: 0.62, tall: 1.55, boom: 0.26, rest })
  const { root } = machine
  const cushion = pad(0.3, 0.86)
  cushion.position.set(0, top, 0.1)
  root.add(cushion)
  for (const z of [-0.2, 0.4]) root.add(rod(v(0, 0.03, z), v(0, top - 0.08, z), 0.028))
  root.add(box(0.07, 0.05, 1.75, materials.frame, 0, 0.05, 0.6))
  for (const s of [-1, 1]) {
    const plate = box(0.15, 0.024, 0.32, materials.plate)
    plate.position.copy(foot.at).setX(s * foot.at.x).addScaledVector(foot.up, -0.012)
    orient(plate, v(1, 0, 0), foot.up)
    root.add(plate, rod(v(s * foot.at.x, foot.at.y - 0.02, foot.at.z + 0.02), v(0, 0.08, foot.at.z + 0.06), 0.02))
  }
  return machine
}

/** Preacher bench. The arm pad slopes down and away from `edge` at `angle` degrees below level. */
export function preacherBench({ edge, angle, seat, seatZ }: { edge: Vector3; angle: number; seat: number; seatZ: number }): Group {
  const out = new Group()
  const rest = pad(0.6, 0.34, 0.07)
  rest.position.set(0, 0, 0.17)
  const tilted = new Group()
  tilted.add(rest)
  tilted.position.copy(edge)
  tilted.rotation.x = angle * DEG
  out.add(tilted, stool({ top: seat, z: seatZ }))
  const z = edge.z + 0.1
  out.add(rod(v(0, 0.04, z), v(0, edge.y - 0.17, z), 0.03))
  out.add(box(0.07, 0.05, z - seatZ + 0.1, materials.frame, 0, 0.03, (z + seatZ) / 2))
  out.add(box(0.5, 0.045, 0.07, materials.frame, 0, 0.0225, z + 0.06), box(0.42, 0.045, 0.07, materials.frame, 0, 0.0225, seatZ - 0.05))
  return out
}

/** Sled leg press. The platform slides along `slope` degrees above level; `platform` is its middle. */
export function legPress({ slope, top, hinge, back }: { slope: number; top: number; hinge: number; back: number }) {
  const root = new Group()
  const bench = inclineBench({ angle: back, top, hinge, seat: 0.24, seatTilt: 12, back: 0.8, width: 0.4 })
  root.add(bench)
  const along = v(0, Math.sin(slope * DEG), Math.cos(slope * DEG))
  const face = v(0, Math.cos(slope * DEG), -Math.sin(slope * DEG))
  for (const s of [-1, 1]) {
    const low = v(s * 0.36, 0.17, 0)
    const high = low.clone().addScaledVector(along, 1.62)
    root.add(rod(low, high, 0.024, materials.steel), rod(v(s * 0.36, 0.03, 0), low, 0.028))
    root.add(rod(v(s * 0.36, 0.02, high.z), high, 0.03), box(0.07, 0.05, 1.32, materials.frame, s * 0.36, 0.025, 0.58))
    root.add(rod(v(s * 0.28, top - 0.06, hinge + 0.09), v(s * 0.28, top + 0.05, hinge + 0.09), 0.013), rod(v(s * 0.15, top - 0.06, hinge + 0.09), v(s * 0.28, top - 0.06, hinge + 0.09), 0.013))
    root.add(rod(v(s * 0.28, top + 0.03, hinge + 0.09), v(s * 0.28, top + 0.17, hinge + 0.09), 0.0155, materials.rubber))
  }
  root.add(box(0.79, 0.05, 0.07, materials.frame, 0, 0.025, 1.2), box(0.79, 0.05, 0.07, materials.frame, 0, 0.025, 0))

  const sled = new Group()
  sled.add(box(0.6, 0.45, 0.026, materials.plate, 0, 0, 0.013), box(0.78, 0.06, 0.06, materials.frame, 0, -0.2, 0.06), box(0.5, 0.06, 0.05, materials.frame, 0, 0.14, 0.05))
  for (const s of [-1, 1]) {
    sled.add(box(0.05, 0.05, 0.3, materials.frame, s * 0.22, 0.05, 0.17))
    sled.add(rod(v(0, 0.05, 0.3), v(s * 0.48, 0.05, 0.3), 0.024, materials.steel))
    for (const i of [0, 1]) {
      const disc = plate(0.165, 0.036)
      disc.position.set(s * (0.33 + i * 0.041), 0.05, 0.3)
      sled.add(disc)
    }
  }
  sled.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(v(1, 0, 0), face, along))
  root.add(sled)
  return { root, along, face, move: (platform: Vector3) => sled.position.copy(platform) }
}

/**
 * Lever that swings about a knee, with a roller across both legs. It sits on the athlete's right, so
 * the working legs stay in view from the left.
 */
export function kneeLever(pivot: Vector3) {
  const root = new Group()
  const arm = rod(v(0, 0, 0), v(0, 1, 0), 0.02)
  const cross = rod(v(0, 0, 0), v(0, 1, 0), 0.016, materials.steel)
  const foam = roller(0.36, 0.05)
  const hub = mesh(new CylinderGeometry(0.06, 0.06, 0.05, 32), materials.plate)
  const x = -0.29
  hub.rotation.z = Math.PI / 2
  hub.position.set(x, pivot.y, pivot.z)
  root.add(arm, cross, foam, hub)
  return {
    root,
    /** Put the middle of the roller at `at`. */
    move(at: Vector3) {
      stretch(arm, v(x, pivot.y, pivot.z), v(x, at.y, at.z))
      stretch(cross, v(x, at.y, at.z), v(-0.16, at.y, at.z))
      foam.position.copy(at).setX(0)
    },
  }
}

/** Weight stack on its own, for machines driven by a lever. */
export function weightStack(at: Vector3, height = 1.35, turn = 0) {
  return stack(at, height, turn)
}

/** Fly machine: seat and back pad, with two arms that hang from pivots above the shoulders. */
export function flyMachine({ top, hinge, back, shoulder }: { top: number; hinge: number; back: number; shoulder: Vector3 }) {
  const root = new Group()
  root.add(inclineBench({ angle: back, top, hinge, back: 0.74, seat: 0.36 }))
  const tower = stack(v(0, 0, hinge - 0.52), 2.0)
  root.add(tower.root)
  const beam = shoulder.y + 0.4
  root.add(box(0.62, 0.07, 0.07, materials.frame, 0, beam + 0.07, shoulder.z), box(0.07, 0.07, 0.52 + shoulder.z - hinge, materials.frame, 0, beam + 0.07, (shoulder.z + hinge - 0.52) / 2))
  const arms = [1, -1].map((s) => {
    const pivot = v(s * shoulder.x, beam, shoulder.z)
    const across = rod(v(0, 0, 0), v(0, 1, 0), 0.02)
    const drop = rod(v(0, 0, 0), v(0, 1, 0), 0.018)
    const grip = rod(v(0, 0, 0), v(0, 1, 0), 0.0165, materials.rubber)
    root.add(across, drop, grip, rod(v(pivot.x, beam - 0.03, pivot.z), v(pivot.x, beam + 0.05, pivot.z), 0.034, materials.plate))
    return { pivot, across, drop, grip }
  })
  return {
    root,
    lift: tower.lift,
    /** Bring the left and right handles to the hands. */
    move(hands: Vector3[]) {
      hands.forEach((hand, i) => {
        const { pivot, across, drop, grip } = arms[i]
        const outward = hand.clone().sub(pivot).setY(0).normalize()
        const knee = hand.clone().addScaledVector(outward, 0.075).setY(pivot.y)
        stretch(across, pivot, knee)
        stretch(drop, knee, hand.clone().addScaledVector(outward, 0.075).add(v(0, 0.075, 0)))
        stretch(grip, hand.clone().add(v(0, -0.075, 0)), hand.clone().add(v(0, 0.09, 0)))
      })
    },
  }
}

/** Treadmill with a moving belt. The walking surface is at `top`; `travel` is how far the belt has run. */
export function treadmill(top: number) {
  const root = new Group()
  root.add(box(0.62, 0.09, 1.62, materials.frame, 0, top - 0.055, 0.02), box(0.5, 0.012, 1.56, materials.rubber, 0, top - 0.006, 0.02))
  for (const s of [-1, 1]) {
    root.add(box(0.07, 0.02, 1.56, materials.plate, s * 0.275, top + 0.004, 0.02))
    root.add(box(0.05, 0.05, 0.05, materials.rubber, s * 0.26, 0.025, -0.68), box(0.05, 0.05, 0.05, materials.rubber, s * 0.26, 0.025, 0.7))
    root.add(rod(v(s * 0.31, top - 0.04, 0.66), v(s * 0.31, top + 0.98, 0.78), 0.026))
    root.add(rod(v(s * 0.31, top + 0.9, 0.77), v(s * 0.31, top + 0.86, 0.34), 0.018, materials.rubber))
  }
  const screen = box(0.6, 0.26, 0.05, materials.plate, 0, top + 1.06, 0.79)
  screen.rotation.x = -0.5
  const glow = box(0.34, 0.14, 0.012, materials.accent, 0, top + 1.07, 0.765, 0.004)
  glow.rotation.x = -0.5
  root.add(screen, glow, box(0.64, 0.05, 0.06, materials.frame, 0, top + 0.93, 0.78))
  const gap = 0.26
  const marks = Array.from({ length: 6 }, () => box(0.46, 0.002, 0.012, materials.frame, 0, top + 0.0005, 0, 0.0005))
  root.add(...marks)
  return {
    root,
    gap,
    run(travel: number) {
      marks.forEach((mark, i) => (mark.position.z = 0.8 - ((((i * gap + travel) % (6 * gap)) + 6 * gap) % (6 * gap))))
    },
  }
}

/** Exercise mat on the floor. */
export function mat(length = 1.75, width = 0.62): Mesh {
  return box(width, 0.012, length, materials.pad, 0, 0.004, 0, 0.005)
}

/** Free a tree of generated meshes. Materials are shared, so only geometry goes. */
export function disposeTree(root: Object3D): void {
  root.traverse((node) => {
    if (node instanceof Mesh) (node.geometry as BufferGeometry).dispose()
  })
}
