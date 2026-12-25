/**
 * Renders every exercise demonstration to seamless loops, from the same 3D scene the app shows
 * live. Needs Microsoft Edge, ffmpeg and Python with Pillow. Usage:
 *   npm run demos                      all exercises
 *   npm run demos -- barbell-squat     just these
 *   options: --out=public/demos, --part=1/2 (split the list between two processes)
 *
 * For each exercise: a WebP loop and a small still on the day and on the night stage, and a GIF.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStudio } from './studio-browser.mjs'

const args = process.argv.slice(2)
const flag = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const ids = args.filter((a) => !a.startsWith('--'))
const out = flag('out', 'public/demos')
const [part, parts] = flag('part', '1/1').split('/').map(Number)

const SIZE = 480
const GIF = 360
const FPS = 20
const THEMES = { day: 'light', night: 'dark' }

const run = (command, parameters) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, parameters, { stdio: ['ignore', 'inherit', 'inherit'] })
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${command} failed`))))
  })

/** The GIF keeps every second frame. It has no soft edges, so it is always drawn on the night stage. */
const gif = (frames, backdrop, file) =>
  run('ffmpeg', [
    ...['-y', '-loglevel', 'error', '-threads', '2', '-framerate', String(FPS), '-i', join(frames, '%03d.png'), '-loop', '1', '-framerate', String(FPS), '-i', backdrop],
    '-filter_complex',
    [
      `[1:v][0:v]overlay=format=rgb:shortest=1,select='not(mod(n,2))',setpts=N/${FPS / 2}/TB,scale=${GIF}:${GIF}:flags=lanczos,split[a][b]`,
      '[a]palettegen=max_colors=160:stats_mode=full[palette]',
      '[b][palette]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    ].join(';'),
    ...['-r', String(FPS / 2), '-loop', '0', file],
  ])

mkdirSync(out, { recursive: true })
const { page, close } = await openStudio({ width: SIZE, height: SIZE })
const scratch = mkdtempSync(join(tmpdir(), 'myfit-demos-'))
for (const [name, theme] of Object.entries(THEMES)) {
  writeFileSync(join(scratch, `${name}.png`), Buffer.from(await page.evaluate(([theme, size]) => window.studio.backdrop(theme, size), [theme, SIZE]), 'base64'))
}

const all = ids.length ? ids : await page.evaluate(() => window.studio.ids)
let total = 0
let encoding = Promise.resolve()
for (const id of all.filter((_, i) => i % parts === part - 1)) {
  await page.evaluate(([id, size]) => window.studio.show(id, size), [id, SIZE])
  const { loop: seconds, middle } = await page.evaluate(() => ({ loop: window.studio.loop, middle: window.studio.middle }))
  // An even count keeps the GIF seamless too.
  const count = 2 * Math.round((seconds * FPS) / 2)
  const frames = join(scratch, id)
  mkdirSync(frames)
  const batch = 8
  for (let i = 0; i < count; i += batch) {
    const times = Array.from({ length: Math.min(batch, count - i) }, (_, j) => ((i + j) / count) * seconds)
    const shots = await page.evaluate((times) => window.studio.frames(times), times)
    shots.forEach((shot, j) => writeFileSync(join(frames, `${String(i + j).padStart(3, '0')}.png`), Buffer.from(shot, 'base64')))
  }
  // Encode one exercise while the next one is being photographed.
  await encoding
  encoding = (async () => {
    const still = Math.round((middle / seconds) * count)
    await Promise.all([
      gif(frames, join(scratch, 'night.png'), `${out}/${id}.gif`),
      run('python', ['scripts/encode-loop.py', frames, scratch, `${out}/${id}`, String(1000 / FPS), String(still)]),
    ])
    rmSync(frames, { recursive: true, force: true })
    const sizes = ['day.webp', 'night.webp', 'gif', 'day.still.webp', 'night.still.webp'].map((end) => statSync(`${out}/${id}.${end}`).size)
    total += sizes.reduce((sum, n) => sum + n, 0)
    console.log(`${id}: ${count} frames, ${sizes.map((n) => (n / 1024).toFixed(0)).join(' / ')} KB`)
  })()
}
await encoding
console.log(`total ${(total / 1048576).toFixed(1)} MB`)
rmSync(scratch, { recursive: true, force: true })
await close()
