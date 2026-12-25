import { type Body, distance, type JointName, point } from './body'
import type { Sight } from './tracker'

const LIMBS: readonly (readonly [JointName, JointName])[] = [
  ['shoulder', 'elbow'],
  ['elbow', 'wrist'],
  ['shoulder', 'hip'],
  ['hip', 'knee'],
  ['knee', 'ankle'],
]

/** Draws the followed joints over a picture that fills the canvas. */
export function drawBody(canvas: HTMLCanvasElement, body: Body): void {
  const context = canvas.getContext('2d')!
  const { height } = canvas
  const width = Math.max(height / 150, 2)
  const accent = getComputedStyle(canvas).getPropertyValue('--joint') || '#5fe0cf'
  const lines: [JointName, 'L' | 'R', JointName, 'L' | 'R'][] = [...(['L', 'R'] as const).flatMap((side) => LIMBS.map(([a, b]): [JointName, 'L' | 'R', JointName, 'L' | 'R'] => [a, side, b, side])), ['shoulder', 'L', 'shoulder', 'R'], ['hip', 'L', 'hip', 'R']]
  context.lineCap = 'round'
  // A dark edge keeps the lines visible on a bright background.
  for (const [colour, thick] of [
    ['rgb(3 12 22 / 0.55)', width * 2],
    ['#fff', width],
  ] as const) {
    context.strokeStyle = colour
    context.lineWidth = thick
    context.beginPath()
    for (const [a, sideA, b, sideB] of lines) {
      const [from, to] = [point(body, a, sideA), point(body, b, sideB)]
      if (Math.min(from.seen, to.seen) < 0.4 || distance(from, to) === 0) continue
      context.moveTo(from.x * height, from.y * height)
      context.lineTo(to.x * height, to.y * height)
    }
    context.stroke()
  }
  context.fillStyle = accent
  for (const joint of ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'] as const) {
    for (const side of ['L', 'R'] as const) {
      const { x, y, seen } = point(body, joint, side)
      if (seen < 0.4) continue
      context.beginPath()
      context.arc(x * height, y * height, width * 1.7, 0, Math.PI * 2)
      context.fill()
    }
  }
}

/** The body at a time in the video, if it was seen around then. */
export function bodyAt(sights: readonly Sight[], seconds: number): Body | null {
  let [low, high] = [0, sights.length - 1]
  while (low < high) {
    const middle = (low + high) >> 1
    if (sights[middle].at < seconds) low = middle + 1
    else high = middle
  }
  const near = [sights[low - 1], sights[low]].filter(Boolean).sort((a, b) => Math.abs(a.at - seconds) - Math.abs(b.at - seconds))[0]
  return near && Math.abs(near.at - seconds) < 0.35 ? near.flat : null
}
