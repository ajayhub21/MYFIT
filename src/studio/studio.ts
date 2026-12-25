/** Development only. Lets scripts pose and photograph the demonstrations. See scripts/. */
import { demos } from '../scene/exercises'
import { filmGuides } from '../form/guides'
import { createStage } from '../scene/stage'
import { DEFAULT_TEMPO } from '../scene/tempo'
import '../styles/tokens.css'
import { perform, phoneFor, reachOf } from './film'
import type { MuscleId } from '../data/muscles'

const canvas = document.createElement('canvas')
document.body.append(canvas)
const stage = await createStage(canvas, '/models/athlete.glb', { preserve: true })

const studio = {
  ready: true,
  ids: [...demos.keys()],
  /** Seconds in one loop, and the moment halfway through the lift. */
  loop: 0,
  middle: 0,
  show(id: string, size: number, view?: { turn?: number; tilt?: number }) {
    const demo = demos.get(id)
    if (!demo) throw new Error(`No demo called ${id}`)
    stage.resize(size, size)
    stage.show(demo)
    if (view) stage.look(view)
    studio.loop = stage.loopSeconds
    const { rest, out } = { ...DEFAULT_TEMPO, ...demo.tempo }
    studio.middle = demo.cycle ? 0 : rest / 2 + out * 0.6
    return { sides: demo.sides ?? 1, cycle: demo.cycle ?? 0, view: stage.view }
  },
  look(view: { turn?: number; tilt?: number }, zoom?: number) {
    stage.look(view, zoom)
  },
  /** Photograph a fixed point of the repetition, optionally close up on one joint. */
  hold(k: number, repetition = 0, joint = '', span = 0.4) {
    stage.hold(k, repetition)
    if (joint) stage.closeUp(joint, span)
    stage.render()
    return { image: canvas.toDataURL('image/png'), report: JSON.parse(JSON.stringify(stage.rig.report)) }
  },
  /** Photograph the rest pose with some muscles lit, for checking the masks. */
  muscles(primary: MuscleId[], secondary: MuscleId[], turn: number, size: number) {
    stage.resize(size, size)
    stage.showRest(primary, secondary, { turn, tilt: 2 })
    stage.render()
    return canvas.toDataURL('image/png')
  },
  filmed: [...filmGuides.keys()],
  /** The halfway point of the lift as the phone should see it for the form check, as a WebP. */
  async phone(id: string, width: number, height: number) {
    const demo = demos.get(id)!
    const { view } = filmGuides.get(id)!
    stage.resize(width, height)
    stage.show(demo)
    stage.look({ turn: view, tilt: 6 })
    stage.camera.copy(phoneFor(reachOf(perform(demo, stage.rig, { fps: 3 })), view, { aspect: width / height }))
    stage.hold(0.55)
    stage.render()
    const target = new OffscreenCanvas(width, height)
    target.getContext('2d')!.drawImage(canvas, 0, 0)
    return encode(target, 'image/webp')
  },
  /** The app's own stage colour for a theme, as a PNG to lay behind the loops. */
  async backdrop(theme: 'light' | 'dark', size: number) {
    document.documentElement.dataset.theme = theme
    const stage = getComputedStyle(document.documentElement).getPropertyValue('--stage')
    const target = new OffscreenCanvas(size, size)
    const ctx = target.getContext('2d')!
    const gradient = ctx.createLinearGradient(0, 0, 0, size)
    for (const [, colour, at] of stage.matchAll(/(#[0-9a-f]{6})\s+([\d.]+)%/gi)) gradient.addColorStop(Number(at) / 100, colour)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
    return encode(target)
  },
  /** Photograph several moments of the loop, as base64 PNGs with a clear background. */
  async frames(times: number[]) {
    const { width, height } = canvas
    const target = new OffscreenCanvas(width, height)
    const ctx = target.getContext('2d')!
    const shots: string[] = []
    for (const seconds of times) {
      stage.seek(seconds)
      stage.render()
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(canvas, 0, 0)
      shots.push(await encode(target))
    }
    return shots
  },
}

async function encode(target: OffscreenCanvas, type = 'image/png'): Promise<string> {
  const bytes = new Uint8Array(await (await target.convertToBlob({ type, quality: 0.86 })).arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}

declare global {
  interface Window {
    studio: typeof studio
  }
}
window.studio = studio
