/**
 * Development aid: films the 3D athlete doing every exercise right, and then with one deliberate
 * mistake at a time, and runs the app's own camera check on each film with the real body tracker.
 * Usage: node scripts/form-lab.mjs [--good | --mistakes] [--off=0] [--height=0.9] [--reps=3] [--fps=10] [id ...]
 */
import { openStudio } from './studio-browser.mjs'

const args = process.argv.slice(2)
const flag = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const ids = args.filter((a) => !a.startsWith('--'))
const options = { off: Number(flag('off', 0)), height: Number(flag('height', 0.9)), reps: Number(flag('reps', 3)), fps: Number(flag('fps', 10)) }

const { page, close } = await openStudio({ width: 360, height: 640, name: 'lab' })
const films = (await page.evaluate(() => window.lab.films)).filter(([id, mistake]) => (!ids.length || ids.includes(id)) && (!args.includes('--good') || !mistake) && (!args.includes('--mistakes') || mistake))
const started = Date.now()
const count = { right: 0, wrong: 0 }
for (const [id, mistake] of films) {
  const film = await page.evaluate(([id, mistake, options]) => window.lab.film(id, mistake, options), [id, mistake, options])
  count[film.ok ? 'right' : 'wrong']++
  console.log(`${film.ok ? 'ok  ' : 'FAIL'} ${id}: ${mistake || 'good form'} | reps ${film.reps}${film.problem ? ` problem ${film.problem}` : ''} | to work on: ${film.bad.join(', ') || '-'}${film.expected ? ` | expected ${film.expected}` : ''}${film.missed > 0 ? ` | frames without a person ${film.missed}` : ''}`)
}
console.log(`${count.right} of ${films.length} right in ${Math.round((Date.now() - started) / 1000)} s`)
await close()
