/** Development only. Films the 3D athlete with a make-believe phone and runs the real camera check on it. */
import { filmGuides } from '../form/guides'
import { judge } from '../form/judge'
import { createTracker, type Sight } from '../form/tracker'
import { demos } from '../scene/exercises'
import { createStage } from '../scene/stage'
import { perform, phoneFor, reachOf, setSeconds } from './film'
import { mistakes, spoil } from './mistakes'

const shot = document.createElement('canvas')
const picture = document.createElement('canvas')
document.body.append(picture)
const stage = await createStage(shot, '/models/athlete.glb', { preserve: true })
const tracker = await createTracker()

/** The athlete in a room with things in it, because gyms are not empty and dark blue. */
function photograph(): void {
  stage.render()
  const { width, height } = shot
  picture.width = width
  picture.height = height
  const context = picture.getContext('2d')!
  const fill = (colour: string, x: number, y: number, w: number, h: number) => {
    context.fillStyle = colour
    context.fillRect(x * width, y * height, w * width, h * height)
  }
  fill('#a7a39b', 0, 0, 1, 0.66)
  fill('#c3cbd1', 0.08, 0.1, 0.34, 0.4)
  fill('#3b3f45', 0.62, 0.2, 0.05, 0.46)
  fill('#3b3f45', 0.86, 0.2, 0.05, 0.46)
  fill('#6c3130', 0.6, 0.3, 0.33, 0.05)
  fill('#565049', 0, 0.66, 1, 0.34)
  fill('#2f2c2a', 0.05, 0.6, 0.2, 0.09)
  context.drawImage(shot, 0, 0)
}

/** Puts the athlete and the phone in their places. */
function setUp(id: string, mistake: string, off = 0, height = 0.9) {
  const guide = filmGuides.get(id)!
  const wrong = mistakes[id].find(({ name }) => name === mistake)
  const demo = wrong ? spoil(demos.get(id)!, wrong) : demos.get(id)!
  const turn = guide.view + off
  stage.resize(360, 640)
  stage.show(demo)
  stage.look({ turn, tilt: 4 })
  stage.camera.copy(phoneFor(reachOf(perform(demos.get(id)!, stage.rig, { fps: 3 })), turn, { height, aspect: 360 / 640 }))
  return { guide, wrong, demo }
}

const lab = {
  ready: true,
  /** The names of the films to make: good form, and every deliberate mistake. */
  films: [...filmGuides.keys()].flatMap((id) => [[id, ''], ...mistakes[id].map(({ name }) => [id, name])]),
  /** One second of a set as pictures, to make a real video file. Empty after the last repetition. */
  shoot(id: string, mistake: string, second: number, { reps = 3, fps = 15 } = {}): string[] {
    const { demo } = setUp(id, mistake)
    const count = Math.round(setSeconds(demo, reps) * fps)
    const pictures = Array.from({ length: Math.min(fps, count - second * fps) }, (_, i) => second * fps + i)
    return pictures.map((i) => {
      stage.seek(i / fps)
      photograph()
      return picture.toDataURL('image/jpeg', 0.92)
    })
  },
  /** Films a set and judges it, exactly as the app does with a video. */
  async film(id: string, mistake = '', { off = 0, height = 0.9, reps = 3, fps = 10 } = {}) {
    const { guide, wrong, demo } = setUp(id, mistake, off, height)
    tracker.restart()
    const sights: Sight[] = []
    const seconds = setSeconds(demo, reps)
    for (let at = 0; at < seconds; at += 1 / fps) {
      stage.seek(at)
      photograph()
      const sight = await tracker.read(picture, at)
      if (sight) sights.push(sight)
    }
    const verdict = judge(sights, guide)
    const bad = verdict.problem ? [] : verdict.findings.filter(({ good }) => !good).map(({ rule }) => rule)
    return { id, mistake, expected: wrong?.rule ?? null, problem: verdict.problem, reps: verdict.problem ? 0 : verdict.reps, bad, ok: !verdict.problem && (wrong ? bad.includes(wrong.rule) : !bad.length), missed: Math.round(seconds * fps) - sights.length }
  },
}

declare global {
  interface Window {
    lab?: typeof lab
  }
}
window.lab = lab
