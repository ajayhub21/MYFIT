/**
 * Development aid: every demonstration at the start, middle and end of the repetition, four to a page.
 * Usage: node scripts/overview.mjs <out-dir> [--size=300] [--side] [id ...]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { openStudio } from './studio-browser.mjs'

const args = process.argv.slice(2)
const [out, ...ids] = args.filter((a) => !a.startsWith('--'))
const size = Number(args.find((a) => a.startsWith('--size='))?.split('=')[1] ?? 300)
const side = args.includes('--side')
mkdirSync(out, { recursive: true })
const { page, close } = await openStudio({ width: 800, height: 800 })
const wanted = ids.length ? ids : await page.evaluate(() => window.studio.ids)
const perPage = 4
for (let start = 0; start < wanted.length; start += perPage) {
  const batch = wanted.slice(start, start + perPage)
  const result = await page.evaluate(async ([batch, size, side]) => {
    const { studio } = window
    const sheet = Object.assign(document.createElement('canvas'), { width: size * 4, height: size * batch.length })
    const ctx = sheet.getContext('2d')
    const log = []
    for (const [row, id] of batch.entries()) {
      const info = studio.show(id, size)
      const shots = []
      for (const k of [0, 0.5, 1]) {
        const shot = studio.hold(k)
        shots.push(shot.image)
        const r = shot.report
        const far = Object.entries(r.stretch).filter(([, d]) => Math.abs(d) > 0.004).map(([n, d]) => `${n} ${(d * 100).toFixed(1)}cm`)
        log.push(`${id} k=${k} elbow ${r.elbow.L.toFixed(0)}/${r.elbow.R.toFixed(0)} knee ${r.knee.L.toFixed(0)}/${r.knee.R.toFixed(0)} forearm ${r.forearm.L.toFixed(0)}/${r.forearm.R.toFixed(0)} wrist ${r.wrist.L.toFixed(0)}/${r.wrist.R.toFixed(0)}${far.length ? ' OUT OF REACH ' + far.join(', ') : ''}`)
      }
      studio.look(side ? { turn: 90, tilt: 4 } : { turn: info.view.turn + 80, tilt: 8 })
      shots.push(studio.hold(1, info.sides - 1).image)
      for (const [column, src] of shots.entries()) {
        const image = new Image()
        image.src = src
        await image.decode()
        const g = ctx.createLinearGradient(0, row * size, 0, (row + 1) * size)
        g.addColorStop(0, '#0c2540'); g.addColorStop(0.62, '#071729'); g.addColorStop(1, '#040d19')
        ctx.fillStyle = g
        ctx.fillRect(column * size, row * size, size, size)
        ctx.drawImage(image, column * size, row * size)
      }
      ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.fillText(id, 8, row * size + 16)
    }
    return { image: sheet.toDataURL('image/png'), log }
  }, [batch, size, side])
  console.log(result.log.join('\n'))
  writeFileSync(`${out}/page-${start / perPage + 1}.png`, Buffer.from(result.image.split(',')[1], 'base64'))
}
await close()
