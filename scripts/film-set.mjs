/**
 * Makes a video file of the 3D athlete doing a set in a gym, as a phone would film it. The browser
 * tests hand it to the form check. Needs Microsoft Edge and ffmpeg. Usage:
 *   node scripts/film-set.mjs barbell-squat e2e/fixtures/squat.mp4 ["name of a mistake"] [--reps=3]
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, statSync } from 'node:fs'
import { dirname } from 'node:path'
import { openStudio } from './studio-browser.mjs'

const args = process.argv.slice(2)
const reps = Number(args.find((arg) => arg.startsWith('--reps='))?.split('=')[1] ?? 3)
const [id, out, mistake = ''] = args.filter((arg) => !arg.startsWith('--'))
const fps = 15

mkdirSync(dirname(out), { recursive: true })
const ffmpeg = spawn('ffmpeg', [...['-y', '-loglevel', 'error', '-f', 'mjpeg', '-framerate', String(fps), '-i', '-'], ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '-1', out]], {
  stdio: ['pipe', 'inherit', 'inherit'],
})
const { page, close } = await openStudio({ width: 360, height: 640, name: 'lab' })
for (let second = 0; ; second++) {
  const pictures = await page.evaluate(([id, mistake, second, options]) => window.lab.shoot(id, mistake, second, options), [id, mistake, second, { reps, fps }])
  for (const picture of pictures) ffmpeg.stdin.write(Buffer.from(picture.split(',')[1], 'base64'))
  if (pictures.length < fps) break
}
ffmpeg.stdin.end()
await once(ffmpeg, 'close')
await close()
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KB`)
