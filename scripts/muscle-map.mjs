/** Development aid: the athlete in the rest pose with every muscle lit in turn. Usage: node scripts/muscle-map.mjs <out-dir> */
import { writeFileSync } from 'node:fs'
import { openStudio } from './studio-browser.mjs'

const out = process.argv[2]
const size = Number(process.argv[3] ?? 560)
const { page, close } = await openStudio({ width: 800, height: 800 })
const sets = [
  [['chestUpper', 'deltFront', 'abs', 'quads', 'forearmInner'], ['chest', 'biceps', 'obliques', 'adductors', 'calves'], 0],
  [['trapsUpper', 'lats', 'triceps', 'glutes', 'calves'], ['upperBack', 'lowerBack', 'deltRear', 'forearmOuter', 'hamstrings'], 180],
  [['deltSide', 'triceps', 'quads', 'lats', 'obliques'], ['deltFront', 'deltRear', 'biceps', 'hamstrings', 'glutes', 'forearmOuter'], 90],
  [['chestUpper', 'deltFront', 'abs', 'quads'], ['chest', 'biceps', 'obliques', 'deltSide', 'calves'], 42],
]
const shots = []
for (const [primary, secondary, turn] of sets) shots.push(await page.evaluate((a) => window.studio.muscles(...a), [primary, secondary, turn, size]))
const sheet = await page.evaluate(async ([images, size]) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: images.length * size, height: size })
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0a1f35'; ctx.fillRect(0, 0, canvas.width, size)
  for (const [i, src] of images.entries()) { const im = new Image(); im.src = src; await im.decode(); ctx.drawImage(im, i * size, 0) }
  return canvas.toDataURL('image/png')
}, [shots, size])
writeFileSync(`${out}/muscles.png`, Buffer.from(sheet.split(',')[1], 'base64'))
await close()
