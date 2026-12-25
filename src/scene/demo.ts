import type { Object3D, Vector3 } from 'three'
import type { MuscleId } from '../data/muscles'
import type { Pose, Rig } from './rig'
import type { View } from './stage'
import type { Tempo } from './tempo'

/** The moving parts of one demonstration, created when it goes on stage. */
export interface Scenery {
  props: Object3D[]
  /**
   * Body position at `k` between the start position (0) and the end position (1). Equipment that
   * leads the movement (a bar path, a machine arm) is moved here too.
   */
  pose(k: number, repetition: number): Pose
  /** Equipment that follows the body, once it has been posed. */
  follow?(rig: Rig, k: number, repetition: number): void
  /** Extra points that must stay in frame. */
  frame?(): Vector3[]
}

/** How an exercise moves: the equipment, the poses and the best angle to watch from. */
export interface Movement {
  /** Matches an entry in src/data/exercises.ts. */
  id: string
  /** 2 when each side takes a turn, as in lunges. */
  sides?: 1 | 2
  /** Seconds per cycle, for continuous movements such as walking. `k` then runs 0..1 steadily. */
  cycle?: number
  view: View
  zoom?: number
  tempo?: Partial<Tempo>
  build(): Scenery
}

/** A movement together with the muscles to light up, which come from the exercise library. */
export interface Demo extends Movement {
  primary: readonly MuscleId[]
  secondary: readonly MuscleId[]
  /** Set for single-arm work, so only the working side lights up. */
  side?: 'left' | 'right'
}
