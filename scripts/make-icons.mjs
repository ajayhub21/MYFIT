/** Draws the app icons for phones from public/favicon.svg. Usage: node scripts/make-icons.mjs */
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const rounded = readFileSync('public/favicon.svg', 'utf8')
// Phones cut their own shape out of these, so the colour has to reach every corner.
const square = rounded.replace(' rx="7"', '')
const icons = [
  ['icon-192.png', 192, rounded],
  ['icon-512.png', 512, rounded],
  ['icon-maskable-512.png', 512, square],
  ['apple-touch-icon.png', 180, square],
]

const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage()
for (const [name, size, svg] of icons) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  await page.screenshot({ path: `public/${name}`, omitBackground: true })
}
await browser.close()
