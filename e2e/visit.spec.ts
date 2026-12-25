import { expect, open, saved, test } from './app'

test('the first visit asks for details, sets a goal and fits the meals', async ({ page }) => {
  await open(page, { empty: true })
  await expect(page.getByRole('heading', { name: 'Welcome to MY FIT' })).toBeVisible()
  await page.getByLabel('Name').fill('Alex')
  await page.getByRole('radio', { name: 'Male', exact: true }).check()
  await page.getByRole('spinbutton', { name: 'Age' }).fill('25')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('spinbutton', { name: 'Height' }).fill('170')
  await page.getByRole('spinbutton', { name: 'Weight today' }).fill('55')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('radio', { name: 'Vegetarian' }).check()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Your daily goal, Alex' })).toBeVisible()
  await page.getByRole('button', { name: 'Start', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Monday' })).toBeVisible()
  const { settings, body, meals } = await saved(page)
  expect(settings).toMatchObject({ welcomed: true, name: 'Alex', height: 170, target: 65 })
  expect(body.map(({ kg }) => kg)).toEqual([55])
  expect(meals.diet).toBe('veg')

  // Asked once only.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Monday' })).toBeVisible()
})

test('every section opens and nothing is wider than the screen', async ({ page }) => {
  await open(page)
  for (const [link, heading] of [
    ['Dashboard', 'Monday'],
    ['Workouts', 'Workouts'],
    ['Calendar', 'Calendar'],
    ['Meal Plan', 'Meal Plan'],
    ['Progress', 'Progress'],
  ]) {
    await page.getByRole('navigation').getByRole('link', { name: link }).filter({ visible: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), link).toBeLessThanOrEqual(0)
  }
})

test('the sun and the moon follow the clock', async ({ page }) => {
  await open(page)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.clock.setFixedTime('2026-12-21T21:00:00+05:30')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('works without internet once it was opened', async ({ page, context }) => {
  await open(page)
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(({ active }) => active?.state === 'activated'))
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Monday' })).toBeVisible()
  await page.goto('#/meals')
  await page.getByRole('button', { name: 'Add food' }).click()
  await page.getByRole('searchbox', { name: 'Search a food' }).fill('2 dosa')
  await page.getByRole('button', { name: 'Add Dosa, 2 dosas' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  expect((await saved(page)).days['2026-12-21'].extras).toMatchObject([{ title: 'Dosa', portion: { food: 'dosa', unit: 'dosa', amount: 2 } }])
})

test('can be installed as an app', async ({ page, request, baseURL }) => {
  await open(page)
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await request.get(new URL(href!, page.url()).href)).json()
  expect(manifest).toMatchObject({ name: 'MY FIT', display: 'standalone' })
  expect(new URL(manifest.start_url, new URL(href!, page.url())).href.startsWith(baseURL!)).toBe(true)
  for (const { src } of manifest.icons) expect((await request.get(new URL(src, new URL(href!, page.url())).href)).status(), src).toBe(200)
})
