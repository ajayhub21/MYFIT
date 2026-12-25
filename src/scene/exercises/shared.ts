import type { Object3D, Vector3 } from 'three'
import { type CableMachine, cableBar, dumbbell, orient, rope, ropeEnd, stirrup } from '../equipment'
import { v } from '../poses'
import { type Rig, type Side, SIDES } from '../rig'

/** Equipment that stays in the hands: what to put on stage and how to keep it there. */
export interface Held {
  props: Object3D[]
  follow(rig: Rig, k?: number): void
}

export function dumbbells(size?: number, sides: readonly Side[] = SIDES): Held {
  const weights = sides.map(() => dumbbell(size))
  return {
    props: weights,
    follow(rig) {
      sides.forEach((side, i) => {
        const { at, thumb, palm } = rig.handle(side, 0.0155)
        weights[i].position.copy(at)
        orient(weights[i], thumb, palm)
      })
    },
  }
}

/** Rope on a cable. The free ends leave each hand past the little finger, or past the thumb. */
export function ropeOn(machine: CableMachine, free: 'littleFinger' | 'thumb'): Held {
  const line = rope()
  return {
    props: [machine.root, line.root],
    follow(rig) {
      const hands = SIDES.map((side) => rig.handle(side, 0.0125))
      const end = ropeEnd(machine.pulley, hands.map((hand) => hand.at))
      line.lay(end, hands.map(({ at, thumb }) => ({ at, beyond: free === 'thumb' ? thumb : thumb.negate() })))
      machine.pull(end)
    },
  }
}

const middle = (rig: Rig, radius: number): Vector3 => rig.handle('L', radius).at.add(rig.handle('R', radius).at).multiplyScalar(0.5)

/** Straight bar on a cable, held in both hands. */
export function barOn(machine: CableMachine, length = 0.46): Held {
  const bar = cableBar(length)
  return {
    props: [machine.root, bar],
    follow(rig) {
      const at = middle(rig, 0.014)
      const line = machine.pulley.clone().sub(at).normalize()
      bar.position.copy(at)
      orient(bar, v(1, 0, 0), line)
      machine.pull(at.addScaledVector(line, 0.055))
    },
  }
}

/** Stirrup handle on a cable, held in one hand. */
export function stirrupOn(machine: CableMachine, side: Side): Held {
  const handle = stirrup()
  return {
    props: [machine.root, handle],
    follow(rig) {
      const { at, thumb } = rig.handle(side, 0.0155)
      const line = machine.pulley.clone().sub(at).normalize()
      handle.position.copy(at)
      orient(handle, thumb, line)
      machine.pull(at.clone().add(v(0, 0.12, 0).applyQuaternion(handle.quaternion)))
    },
  }
}

/** Any bar held in both hands: follows the middle of the two grips. */
export function barIn(bar: Object3D, radius = 0.014, roll: (k: number) => number = () => 0): Held {
  return {
    props: [bar],
    follow(rig, k = 0) {
      const left = rig.handle('L', radius, roll(k))
      const right = rig.handle('R', radius, roll(k))
      bar.position.copy(left.at).add(right.at).multiplyScalar(0.5)
      orient(bar, v(1, 0, 0), left.palm.add(right.palm).setX(0))
    },
  }
}
