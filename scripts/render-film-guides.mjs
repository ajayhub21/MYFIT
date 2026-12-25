/**
 * Renders, for every exercise with a form check, what the phone should see: public/demos/<id>.film.webp
 * Usage: node scripts/render-film-guides.mjs [id ...]
 */
import { writeFileSync } from 'node:fs'
import { openStudio } from './studio-browser.mjs'

const ids = process.argv.slice(2)
const { page, close } = await openStudio({ width: 360, height: 480 })
let total = 0
for (const id of ids.length ? ids : await page.evaluate(() => window.studio.filmed)) {
  const picture = Buffer.from(await page.evaluate((id) => window.studio.phone(id, 360, 480), id), 'base64')
  writeFileSync(`public/demos/${id}.film.webp`, picture)
  total += picture.length
}
console.log(`${Math.round(total / 1024)} KB`)
await close()
