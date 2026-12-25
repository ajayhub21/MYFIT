import { readFileSync } from 'node:fs'
import { Bone, Vector3 } from 'three'
import type { Athlete } from '../scene/athlete'

interface Node {
  name?: string
  translation?: [number, number, number]
  children?: number[]
  extras?: { tip?: [number, number, number] }
}

/** The athlete's skeleton read straight from the model file, for tests that pose it without drawing. */
export function loadSkeleton(file = 'public/models/athlete.glb'): Athlete {
  const data = readFileSync(file)
  const { nodes, skins } = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))) as { nodes: Node[]; skins: { joints: number[] }[] }
  const bones = new Map<string, Bone>()
  const rest = new Map<string, Vector3>()
  const tips = new Map<string, Vector3>()
  const joints = new Set(skins[0].joints)

  const visit = (index: number, parent: Bone | null, origin: Vector3) => {
    const node = nodes[index]
    const name = node.name!.replace(/[.[\]:/]/g, '')
    const at = origin.clone().add(new Vector3(...(node.translation ?? [0, 0, 0])))
    const bone = new Bone()
    bone.name = name
    parent?.add(bone)
    bones.set(name, bone)
    rest.set(name, at)
    if (node.extras?.tip) tips.set(name, at.clone().add(new Vector3(...node.extras.tip)))
    for (const child of node.children ?? []) if (joints.has(child)) visit(child, bone, at)
  }
  visit(skins[0].joints[0], null, new Vector3())
  return { bones, rest, tips } as unknown as Athlete
}
