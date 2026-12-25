import {
  ACESFilmicToneMapping,
  AmbientLight,
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { MuscleId } from '../data/muscles'
import { type Athlete, loadAthlete } from './athlete'
import type { Demo, Scenery } from './demo'
import { disposeTree } from './equipment'
import { type Pose, Rig, SIDES } from './rig'
import { DEFAULT_TEMPO, progress, repSeconds } from './tempo'

export interface View {
  /** Degrees around the athlete: 0 = front, 90 = their left side, 180 = back. */
  turn: number
  /** Degrees above eye level. */
  tilt: number
}

export interface Stage {
  readonly renderer: WebGLRenderer
  readonly rig: Rig
  readonly camera: PerspectiveCamera
  readonly athlete: Athlete
  readonly demo: Demo | null
  readonly view: View
  /** Seconds in one loop: one repetition, or one per side for alternating exercises. */
  readonly loopSeconds: number
  show(demo: Demo): void
  /** The athlete alone in the model's rest pose. */
  showRest(primary: readonly MuscleId[], secondary: readonly MuscleId[], view: View): void
  /** Pose everything for a moment in the loop, without drawing. */
  seek(seconds: number): Pose
  /** Pose a fixed progress (0..1) of the first repetition. */
  hold(progress: number, repetition?: number): Pose
  look(view: Partial<View>, zoom?: number): void
  /** Frame a small area around one joint, for checking grips and contact points. */
  closeUp(joint: string, span: number): void
  resize(width: number, height: number, pixelRatio?: number): void
  render(): void
  dispose(): void
}

export async function createStage(canvas: HTMLCanvasElement, modelUrl: string, options: { antialias?: boolean; preserve?: boolean } = {}): Promise<Stage> {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: options.antialias ?? true,
    preserveDrawingBuffer: options.preserve ?? false,
    powerPreference: 'default',
  })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.setClearColor(0x000000, 0)

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.05)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.32
  room.dispose()
  pmrem.dispose()

  // Key light from the front left, cool sky fill, and two rim lights that lift the outline off the
  // dark stage and rake across the muscles.
  const key = new DirectionalLight('#fff3e2', 2.5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.012
  key.shadow.radius = 5
  const rimLeft = new DirectionalLight('#9fe8ff', 1.7)
  const rimRight = new DirectionalLight('#bfe0ff', 1.25)
  scene.add(key, key.target, rimLeft, rimLeft.target, rimRight, rimRight.target)
  scene.add(new HemisphereLight('#bcd9f2', '#0b2033', 0.5), new AmbientLight('#ffffff', 0.08))

  const floor = new Mesh(new CircleGeometry(4, 64), new ShadowMaterial({ opacity: 0.42 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  const athlete = await loadAthlete(modelUrl)
  scene.add(athlete.root)
  const rig = new Rig(athlete)
  const camera = new PerspectiveCamera(26, 1, 0.1, 30)

  let demo: Demo | null = null
  let scenery: Scenery | null = null
  let props = new Group()
  /** Everything that has to stay in the picture, as spheres. */
  let subjects: { at: Vector3; reach: number }[] = []
  const view: View = { turn: 35, tilt: 10 }
  let zoom = 1

  const tempo = () => ({ ...DEFAULT_TEMPO, ...demo?.tempo })

  function hold(k: number, repetition = 0): Pose {
    if (!demo || !scenery) throw new Error('No exercise on stage')
    const pose = scenery.pose(k, repetition)
    rig.apply(pose)
    scenery.follow?.(rig, k, repetition)
    return pose
  }

  function seek(seconds: number): Pose {
    if (demo?.cycle) return hold((seconds / demo.cycle) % 1)
    const rep = repSeconds(tempo())
    const count = demo?.sides ?? 1
    const at = seconds % (rep * count)
    return hold(progress(tempo(), at % rep), Math.floor(at / rep))
  }

  /** Collect what matters over a whole repetition, so nothing leaves the frame as it moves. */
  function measure(): void {
    subjects = []
    const probes = ['root', 'spine01', ...SIDES.flatMap((s) => [`upperarm01${s}`, `lowerarm01${s}`, `finger3-2${s}`, `lowerleg01${s}`, `foot${s}`, `toes${s}`])]
    for (let rep = 0; rep < (demo?.sides ?? 1); rep++) {
      for (const k of [0, 0.25, 0.5, 0.75, 1]) {
        hold(k, rep)
        const head = rig.joint('head').add(new Vector3(0, 0.07, 0.03).applyQuaternion(rig.turn('head')))
        subjects.push({ at: head, reach: 0.12 })
        for (const name of probes) subjects.push({ at: rig.joint(name), reach: 0.075 })
        for (const at of scenery?.frame?.() ?? []) subjects.push({ at, reach: 0.02 })
      }
    }
    hold(0)
  }

  function closeUp(joint: string, span: number): void {
    subjects = [{ at: rig.joint(joint), reach: span / 2 }]
    aim()
  }

  /** Point the camera from the current angle, as close as it can be with every subject in view. */
  function aim(): void {
    const turn = (view.turn * Math.PI) / 180
    const tilt = (view.tilt * Math.PI) / 180
    const direction = new Vector3(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt))
    const centre = subjects.reduce((sum, { at }) => sum.add(at), new Vector3()).divideScalar(subjects.length)
    camera.position.copy(centre).add(direction)
    camera.lookAt(centre)
    camera.updateMatrixWorld()
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
    const slopeY = Math.tan((camera.fov * Math.PI) / 360) * 0.93
    const slopeX = slopeY * camera.aspect
    let distance = 6
    for (let pass = 0; pass < 12; pass++) {
      let [left, rightmost, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity]
      for (const { at, reach } of subjects) {
        const from = at.clone().sub(centre)
        const depth = distance - from.dot(direction)
        const x = from.dot(right)
        const y = from.dot(up)
        left = Math.min(left, (x - reach) / depth)
        rightmost = Math.max(rightmost, (x + reach) / depth)
        bottom = Math.min(bottom, (y - reach) / depth)
        top = Math.max(top, (y + reach) / depth)
      }
      centre.addScaledVector(right, ((left + rightmost) / 2) * distance).addScaledVector(up, ((bottom + top) / 2) * distance)
      distance *= Math.max((rightmost - left) / 2 / slopeX, (top - bottom) / 2 / slopeY)
    }
    camera.position.copy(centre).addScaledVector(direction, distance / zoom)
    camera.updateMatrixWorld()

    const size = Math.max(...subjects.map(({ at, reach }) => at.distanceTo(centre) + reach)) + 0.35
    // The key light turns with the camera, so the side being shown is always the lit one.
    const lamp = (degrees: number, height: number) => {
      const a = turn + (degrees * Math.PI) / 180
      return new Vector3(Math.sin(a) * 4, height, Math.cos(a) * 4).add(centre)
    }
    key.position.copy(lamp(-38, 4.6))
    key.target.position.copy(centre)
    Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 12 })
    key.shadow.camera.updateProjectionMatrix()
    rimLeft.position.copy(lamp(152, 2.6))
    rimLeft.target.position.copy(centre)
    rimRight.position.copy(lamp(-128, 1.7))
    rimRight.target.position.copy(centre)
  }

  return {
    renderer,
    rig,
    camera,
    athlete,
    get demo() {
      return demo
    },
    get view() {
      return { ...view }
    },
    get loopSeconds() {
      return demo?.cycle ?? repSeconds(tempo()) * (demo?.sides ?? 1)
    },
    show(next) {
      scene.remove(props)
      disposeTree(props)
      demo = next
      scenery = next.build()
      props = new Group()
      props.add(...scenery.props)
      scene.add(props)
      athlete.highlight(next.primary, next.secondary, next.side)
      Object.assign(view, next.view)
      zoom = next.zoom ?? 1
      measure()
      aim()
    },
    showRest(primary, secondary, from) {
      scene.remove(props)
      demo = scenery = null
      for (const [name, bone] of athlete.bones) {
        bone.quaternion.identity()
        if (name === 'root') bone.position.copy(athlete.rest.get(name)!)
      }
      athlete.highlight(primary, secondary)
      Object.assign(view, from)
      subjects = [...athlete.rest.values()].map((at) => ({ at, reach: 0.1 }))
      aim()
    },
    seek,
    hold,
    closeUp,
    look(next, nextZoom) {
      Object.assign(view, next)
      if (nextZoom !== undefined) zoom = nextZoom
      aim()
    },
    resize(width, height, pixelRatio = 1) {
      renderer.setPixelRatio(pixelRatio)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      if (demo) aim()
    },
    render: () => renderer.render(scene, camera),
    dispose() {
      disposeTree(props)
      floor.geometry.dispose()
      floor.material.dispose()
      athlete.dispose()
      environment.dispose()
      renderer.dispose()
    },
  }
}
