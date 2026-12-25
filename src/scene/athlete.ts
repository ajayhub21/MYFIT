import {
  type Bone,
  Color,
  DoubleSide,
  Group,
  MeshStandardMaterial,
  type Object3D,
  type SkinnedMesh,
  Vector3,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { MuscleId } from '../data/muscles'

/** Working muscles glow in the app's own sea colours. */
export const ATHLETE_COLORS = {
  shorts: '#16263c',
  stripe: '#5fe0cf',
  primary: '#0cc4ae',
  secondary: '#2f73dc',
}

export interface Athlete {
  root: Group
  bones: Map<string, Bone>
  /** Joint positions in the rest pose (metres, model space). */
  rest: Map<string, Vector3>
  /** Where the last bone of a chain ends, e.g. a fingertip. */
  tips: Map<string, Vector3>
  meshes: SkinnedMesh[]
  /** Light up the muscles an exercise trains. `side` limits it to one side for single-arm work. */
  highlight(primary: readonly MuscleId[], secondary: readonly MuscleId[], side?: 'left' | 'right'): void
  dispose(): void
}

const GROUPS = 5

interface HighlightUniforms {
  uPrimary: { value: Vector4[] }
  uSecondary: { value: Vector4[] }
  uSide: { value: number }
  uPrimaryColor: { value: Color }
  uSecondaryColor: { value: Color }
  uStripeColor: { value: Color }
  uStrength: { value: number }
}

const flags = () => Array.from({ length: GROUPS }, () => new Vector4(0, 0, 0, 0))

/**
 * Adds muscle highlighting to a standard material. Each muscle is a signed distance stored per
 * vertex (see scripts/muscles.py); taking the largest one per pixel keeps the outline crisp.
 */
function withMuscles(material: MeshStandardMaterial, uniforms: HighlightUniforms, kind: 'skin' | 'shorts') {
  const cavity = kind === 'skin'
  const attributes = Array.from({ length: GROUPS }, (_, i) => `attribute vec4 _m${i};`).join('\n')
  const pick = Array.from(
    { length: GROUPS },
    (_, i) => `
      { vec4 a = mix(vec4(-1.0), _m${i}, uPrimary[${i}]); vPrimary = max(vPrimary, max(max(a.x, a.y), max(a.z, a.w)));
        vec4 b = mix(vec4(-1.0), _m${i}, uSecondary[${i}]); vSecondary = max(vSecondary, max(max(b.x, b.y), max(b.z, b.w))); }`,
  ).join('\n')

  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${attributes}
        attribute ${cavity ? 'vec4 _cavity' : 'float _stripe'};
        uniform vec4 uPrimary[${GROUPS}];
        uniform vec4 uSecondary[${GROUPS}];
        uniform float uSide;
        varying float vPrimary;
        varying float vSecondary;
        varying vec4 vCavity;
        varying float vStripe;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPrimary = -1.0; vSecondary = -1.0;
        ${pick}
        if (uSide != 0.0) {
          float onSide = clamp(position.x * uSide * 40.0, -1.0, 1.0);
          vPrimary = min(vPrimary, onSide);
          vSecondary = min(vSecondary, onSide);
        }
        vCavity = ${cavity ? '_cavity' : 'vec4(0.0)'};
        vStripe = ${cavity ? '-1.0' : '_stripe'};`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uPrimaryColor;
        uniform vec3 uSecondaryColor;
        uniform vec3 uStripeColor;
        uniform float uStrength;
        varying float vPrimary;
        varying float vSecondary;
        varying vec4 vCavity;
        varying float vStripe;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uStripeColor, smoothstep(-0.05, 0.05, vStripe));
        float primary = smoothstep(-0.12, 0.16, vPrimary);
        float secondary = smoothstep(-0.12, 0.16, vSecondary) * (1.0 - primary);
        // The texture is painted in pieces; these gains hide where the pieces meet.
        diffuseColor.rgb *= exp2(vCavity.yzw);
        float relief = clamp(vCavity.x, -1.0, 1.0);
        float shade = 1.0 + relief * (relief < 0.0 ? 0.55 : 0.18);
        diffuseColor.rgb *= shade;
        // Keep the skin's own shading, so a lit muscle still looks like a muscle.
        float tone = shade * (0.56 + 0.8 * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)));
        diffuseColor.rgb = mix(diffuseColor.rgb, uPrimaryColor * tone, primary * uStrength);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSecondaryColor * tone, secondary * uStrength * 0.86);`,
      )
  }
  material.customProgramCacheKey = () => `muscles-${kind}`
}

const canonical = (name: string) => name.replace(/[.[\]:/]/g, '')

export async function loadAthlete(url: string): Promise<Athlete> {
  const gltf = await new GLTFLoader().loadAsync(url)
  const root = new Group()
  root.add(...gltf.scene.children)

  const bones = new Map<string, Bone>()
  const rest = new Map<string, Vector3>()
  const tips = new Map<string, Vector3>()
  const meshes: SkinnedMesh[] = []
  let order: MuscleId[] = []

  root.updateMatrixWorld(true)
  root.traverse((node: Object3D) => {
    if ((node as Bone).isBone) {
      const name = canonical(node.name)
      const position = new Vector3().setFromMatrixPosition(node.matrixWorld)
      bones.set(name, node as Bone)
      rest.set(name, position)
      const tip = node.userData.tip as [number, number, number] | undefined
      if (tip) tips.set(name, position.clone().add(new Vector3(...tip)))
    } else if ((node as SkinnedMesh).isSkinnedMesh) {
      const mesh = node as SkinnedMesh
      meshes.push(mesh)
      if (mesh.name === 'skin') order = mesh.userData.muscles as MuscleId[]
    }
  })

  const uniforms: HighlightUniforms = {
    uPrimary: { value: flags() },
    uSecondary: { value: flags() },
    uSide: { value: 0 },
    uPrimaryColor: { value: new Color(ATHLETE_COLORS.primary) },
    uSecondaryColor: { value: new Color(ATHLETE_COLORS.secondary) },
    uStripeColor: { value: new Color(ATHLETE_COLORS.stripe) },
    uStrength: { value: 0.88 },
  }

  const map = (name: string) => (meshes.find((mesh) => mesh.name === name)?.material as MeshStandardMaterial | undefined)?.map ?? null
  const skin = new MeshStandardMaterial({ map: map('skin'), roughness: 0.56, metalness: 0 })
  withMuscles(skin, uniforms, 'skin')
  const shorts = new MeshStandardMaterial({ color: ATHLETE_COLORS.shorts, roughness: 0.9, metalness: 0, side: DoubleSide })
  withMuscles(shorts, { ...uniforms, uStrength: { value: 0.6 } }, 'shorts')
  const shoes = new MeshStandardMaterial({ map: map('shoes'), roughness: 0.8, metalness: 0, side: DoubleSide })
  const brows = new MeshStandardMaterial({ map: map('brows'), roughness: 0.9, transparent: true, depthWrite: false })
  const eyes = new MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0 })
  const materials: Record<string, MeshStandardMaterial> = { skin, shorts, shoes, brows, eyes }

  for (const mesh of meshes) {
    mesh.material = materials[mesh.name] ?? skin
    mesh.castShadow = mesh.name !== 'brows'
    mesh.receiveShadow = true
    // Poses move the body far from its rest bounds, so skip per-mesh culling.
    mesh.frustumCulled = false
  }

  return {
    root,
    bones,
    rest,
    tips,
    meshes,
    highlight(primary, secondary, side) {
      const write = (target: Vector4[], chosen: readonly MuscleId[]) => {
        target.forEach((group) => group.set(0, 0, 0, 0))
        for (const muscle of chosen) {
          const index = order.indexOf(muscle)
          if (index >= 0) target[Math.floor(index / 4)].setComponent(index % 4, 1)
        }
      }
      write(uniforms.uPrimary.value, primary)
      write(uniforms.uSecondary.value, secondary)
      uniforms.uSide.value = side === 'left' ? 1 : side === 'right' ? -1 : 0
    },
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose()
      for (const material of Object.values(materials)) {
        material.map?.dispose()
        material.dispose()
      }
    },
  }
}
