import { defineConfig, devices } from '@playwright/test'

/**
 * Browser tests against the production build (vite preview). They use the Edge already installed on
 * Windows (channel: 'msedge'), so no Playwright browser download is needed. Run: npm run test:e2e
 * With MYFIT_URL set to the address of the live site, they try that instead.
 */
const LIVE = process.env.MYFIT_URL
const BASE = LIVE ?? 'http://localhost:4181/MYFIT/'

export default defineConfig({
  testDir: 'e2e',
  // Enough for a busy PC, or a slow connection to the live site.
  timeout: 120_000,
  // The 3D scenes are heavy; a few browsers at a time keeps runs reliable.
  workers: 2,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: BASE,
    channel: 'msedge',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    actionTimeout: 8_000,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'msedge' } },
    { name: 'desktop', use: { ...devices['Desktop Edge'], channel: 'msedge' }, testMatch: /(visit|routine)\.spec\.ts/ },
  ],
  webServer: LIVE
    ? undefined
    : {
        command: 'npm run build && npx vite preview --port 4181 --strictPort --bypass-lock',
        url: BASE,
        reuseExistingServer: true,
        timeout: 180_000,
      },
})
