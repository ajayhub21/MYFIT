import { expect, open, saved, test, TODAY } from './app'

// A small picture, so the tests need no photo of anybody.
const photo = (colour: string) => async (page: import('@playwright/test').Page) => {
  const data = await page.evaluate(async (colour) => {
    const canvas = new OffscreenCanvas(600, 800)
    const context = canvas.getContext('2d')!
    context.fillStyle = colour
    context.fillRect(0, 0, 600, 800)
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg' })).arrayBuffer())
    return Array.from(bytes)
  }, colour)
  return { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(data) }
}

test('a workout from start to finish, with a photo and a correction afterwards', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Start workout' }).last().click()
  await expect(page).toHaveURL(/#\/session/)
  await expect(page.getByRole('heading', { level: 1, name: 'Monday' })).toBeHidden()
  const first = await page.getByRole('heading', { level: 1 }).textContent()

  // The first set, with another weight. The next sets take it over, and the rest timer starts.
  await page.getByRole('spinbutton', { name: 'Weight' }).fill('42.5')
  await page.getByRole('spinbutton', { name: 'Reps' }).fill('10')
  await page.getByRole('button', { name: /done$/ }).last().click()
  await expect(page.getByRole('timer').last()).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Weight' })).toHaveValue('42.5')

  // Leaving the workout does not stop it.
  await page.getByRole('button', { name: /Back to the app/ }).click()
  await expect(page.getByText('In progress')).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: 'Continue workout' }).click()
  await expect(page.getByRole('heading', { level: 1, name: first! })).toBeVisible()

  await page.getByRole('button', { name: 'Drop set' }).click()
  await page.getByRole('button', { name: 'Next exercise' }).click()
  await page.getByRole('button', { name: /done$/ }).last().click()
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByLabel('How did it go?').fill('Felt strong')
  await page.getByRole('button', { name: 'Save workout' }).click()

  await expect(page.getByRole('heading', { name: 'Well done' })).toBeVisible()
  await page.getByLabel('Take today’s photo').setInputFiles(await photo('#507a90')(page))
  await page.getByRole('button', { name: 'Save photo' }).click()
  await expect(page.getByRole('img', { name: /Photo from 21 December/ })).toBeVisible()
  await page.getByRole('link', { name: 'Back to the dashboard' }).click()
  await expect(page.getByText('Done at 7:30 am')).toBeVisible()
  await expect(page.getByText('Checked in by your workout')).toBeVisible()

  const { training } = await saved(page)
  expect(training.live).toBeNull()
  const session = training.history.find(({ date }) => date === TODAY)!
  expect(session.note).toBe('Felt strong')
  expect(session.exercises[0]).toMatchObject({ name: first, sets: [{ weight: 42.5, amount: 10, done: true }] })

  // Put a typing mistake right, delete the workout and take that back.
  await page.goto('#/calendar')
  await page.getByRole('button', { name: new RegExp(session.name) }).last().click()
  await page.getByRole('button', { name: 'Correct' }).click()
  await page.getByRole('spinbutton', { name: 'Set 1 weight' }).first().fill('45')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText(/45 kg × 10/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete workout' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  const after = (await saved(page)).training.history
  expect(after.find(({ date }) => date === TODAY)!.exercises[0].sets[0].weight).toBe(45)
  expect(after).toHaveLength(training.history.length)
})

test('photos are part of the backup and come back on a new device', async ({ page, browser }) => {
  await open(page, { path: '#/progress?view=photos' })
  await page.getByRole('button', { name: 'Photos' }).or(page.getByRole('radio', { name: 'Photos' })).or(page.getByRole('link', { name: 'Photos' })).first().click()
  for (const colour of ['#223344', '#a06040']) {
    await page.getByLabel('Take today’s photo').first().setInputFiles(await photo(colour)(page))
    await page.getByRole('button', { name: 'Save photo' }).click()
    await expect(page.getByText('Photo saved on this device').last()).toBeVisible()
  }
  await expect(page.getByRole('heading', { name: '2 photos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Before and after' })).toBeVisible()

  await page.getByRole('button', { name: /settings/i }).first().click()
  await page.getByRole('menuitem', { name: 'Backup' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click()])
  const file = await download.path()
  const before = await saved(page)

  const phone = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  const other = await phone.newPage()
  await open(other, { empty: true })
  await other.getByRole('button', { name: 'I have a backup' }).click()
  await other.getByLabel('Backup file').setInputFiles({ name: download.suggestedFilename(), mimeType: 'application/zip', buffer: (await import('node:fs')).readFileSync(file) })
  await expect(other.getByRole('heading', { name: 'Monday' })).toBeVisible()
  const after = await saved(other)
  expect(after.training.history).toEqual(before.training.history)
  expect(after.body).toEqual(before.body)
  expect(after.days).toEqual(before.days)
  await other.goto('#/progress?view=photos')
  await other.getByRole('button', { name: 'Photos' }).or(other.getByRole('radio', { name: 'Photos' })).or(other.getByRole('link', { name: 'Photos' })).first().click()
  await expect(other.getByRole('heading', { name: '2 photos' })).toBeVisible()
  await phone.close()
})

test('the camera check follows a filmed set and counts it', async ({ page }) => {
  test.setTimeout(150_000)
  await open(page, { path: '#/workouts?day=2' })
  await page.getByRole('button', { name: /^Barbell Squat/ }).first().click()
  await page.getByRole('button', { name: 'Check my form' }).click()
  await page.getByLabel('Choose a video').setInputFiles('e2e/fixtures/squat.mp4')
  await expect(page.getByText('Following your joints')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText(/^3 reps, all good$/)).toBeVisible({ timeout: 100_000 })
  await page.getByRole('switch', { name: 'Keep this video' }).check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Form check saved')).toBeVisible()
  expect((await saved(page)).checks).toMatchObject([{ demo: 'barbell-squat', reps: 3, video: true }])
})
