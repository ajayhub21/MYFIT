import { type BrowserContext, expect, type Page, test as base } from '@playwright/test'
import { pack } from '../src/state/storage'
import type { AppData } from '../src/state/types'
import { sampleData } from '../src/test/sample'

/** A Monday morning, so that every run sees the same workout, the same week and the sun. */
export const TODAY = '2026-12-21'

interface Options {
  /** Starts without any data, like the very first visit. */
  empty?: boolean
  change?: (data: AppData) => void
  path?: string
}

/** Puts eight weeks of sample data in place, stops the calendar at TODAY and opens the app. */
export async function open(page: Page, { empty, change, path = '#/' }: Options = {}): Promise<void> {
  await page.clock.setFixedTime(`${TODAY}T07:30:00+05:30`)
  if (!empty) {
    const data = sampleData(TODAY, 8)
    change?.(data)
    await fill(page.context(), pack(data))
  }
  await page.goto(path)
}

async function fill(context: BrowserContext, saved: string): Promise<void> {
  await context.addInitScript((saved) => {
    if (sessionStorage.getItem('filled')) return
    sessionStorage.setItem('filled', '1')
    localStorage.setItem('myfit-data', saved)
  }, saved)
}

/** What the app has saved, as it stands now. */
export async function saved(page: Page): Promise<AppData> {
  // The app writes shortly after a change.
  await page.waitForTimeout(700)
  return page.evaluate(() => JSON.parse(localStorage.getItem('myfit-data')!).data)
}

/** Every test also fails when the page reports an error. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        // The body tracker reports its start-up like "I0000 00:00:...", and without internet the browser reports what it cannot load.
        if (message.type() === 'error' && !/^[EIW]\d{4} |ERR_INTERNET_DISCONNECTED/.test(message.text())) problems.push(message.text())
      })
      await use(problems)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }
