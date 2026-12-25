/**
 * Opens a development page (studio.html or lab.html) in the installed Edge, with the GPU on, and
 * hands it back once it is ready. Shared by the demo renderer, the pose checker and the form lab.
 */
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

export async function openStudio({ width = 480, height = 480, name = 'studio' } = {}) {
  const server = await createServer({ server: { port: 5199, strictPort: false, hmr: false, watch: null }, logLevel: 'error' })
  await server.listen()
  const port = server.httpServer.address().port
  const browser = await chromium.launch({
    channel: 'msedge',
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (error) => console.error('page error:', error.message))
  page.on('console', (message) => {
    // The body tracker reports its start-up as warnings such as "I0000 00:00:...".
    if ((message.type() === 'error' || message.type() === 'warning') && !/^[IW]\d{4} /.test(message.text())) console.error(`[${message.type()}]`, message.text())
  })
  await page.goto(`http://localhost:${port}/${name}.html`)
  await page.waitForFunction((name) => window[name]?.ready === true, name, { timeout: 90_000 })
  return {
    page,
    async close() {
      await browser.close()
      await server.close()
    },
  }
}
