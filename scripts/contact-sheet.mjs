/**
 * Development aid: photograph demonstrations at several points of the rep and from several angles,
 * and print what the pose solver had to do. Usage:
 *   node scripts/contact-sheet.mjs <out-dir> [id ...] [--views=own,side] [--k=0,0.5,1] [--size=360] [--zoom=1]
 *     [--joint=wristL --span=0.35] [--rep=0] [--suffix=name]
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { openStudio } from './studio-browser.mjs'

const args = process.argv.slice(2)
const flag = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const [out, ...ids] = args.filter((a) => !a.startsWith('--'))
const views = { own: null, front: { turn: 0, tilt: 6 }, side: { turn: 90, tilt: 4 }, back: { turn: 180, tilt: 8 }, right: { turn: -90, tilt: 4 }, top: { turn: 0, tilt: 80 }, quarter: { turn: -40, tilt: 12 } }
const chosen = flag('views', 'own,side').split(',')
const steps = flag('k', '0,0.5,1').split(',').map(Number)
const size = Number(flag('size', 360))
const zoom = Number(flag('zoom', 1))
const joint = flag('joint', '')
const span = Number(flag('span', 0.35))
const rep = Number(flag('rep', 0))
const suffix = flag('suffix', '')
const light = args.includes('--light')

mkdirSync(out, { recursive: true })
const { page, close } = await openStudio({ width: 800, height: 800 })
const wanted = ids.length ? ids : await page.evaluate(() => window.studio.ids)
for (const id of wanted) {
  const info = await page.evaluate(([id, size]) => window.studio.show(id, size), [id, size])
  const rows = []
  let report
  for (const name of chosen) {
    await page.evaluate(([view, zoom]) => window.studio.look(view, zoom), [views[name] ?? info.view, zoom])
    for (const k of steps) {
      const shot = await page.evaluate(([k, rep, joint, span]) => window.studio.hold(k, rep, joint, span), [k, rep, joint, span])
      rows.push(shot.image)
      report = shot.report
      const r = report
      const far = Object.entries(r.stretch).filter(([, d]) => Math.abs(d) > 0.004).map(([n, d]) => `${n} ${(d * 100).toFixed(1)}cm`)
      if (name === chosen[0]) console.log(`${id} k=${k} elbow ${r.elbow.L.toFixed(0)}/${r.elbow.R.toFixed(0)} knee ${r.knee.L.toFixed(0)}/${r.knee.R.toFixed(0)} forearm ${r.forearm.L.toFixed(0)}/${r.forearm.R.toFixed(0)} wrist ${r.wrist.L.toFixed(0)}/${r.wrist.R.toFixed(0)}${far.length ? ' OUT OF REACH ' + far.join(', ') : ''}`)
    }
  }
  const sheet = await page.evaluate(async ([images, columns, size, light]) => {
    const canvas = document.createElement('canvas')
    canvas.width = columns * size
    canvas.height = Math.ceil(images.length / columns) * size
    const ctx = canvas.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 0, size)
    for (const [at, colour] of light ? [[0, '#f4fbff'], [0.62, '#d9edf6'], [1, '#c3e0ee']] : [[0, '#0c2540'], [0.62, '#071729'], [1, '#040d19']]) g.addColorStop(at, colour)
    for (let i = 0; i < images.length; i++) {
      const image = new Image()
      image.src = images[i]
      await image.decode()
      const x = (i % columns) * size, y = Math.floor(i / columns) * size
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = g; ctx.fillRect(0, 0, size, size); ctx.drawImage(image, 0, 0); ctx.restore()
    }
    return canvas.toDataURL('image/png')
  }, [rows, steps.length, size, light])
  writeFileSync(`${out}/${id}${suffix}.png`, Buffer.from(sheet.split(',')[1], 'base64'))
}
await close()
