import { expect, open, saved, test } from './app'

test('exercises can be edited, sorted and deleted without touching past workouts', async ({ page }) => {
  await open(page, { path: '#/workouts?day=0' })
  const before = await saved(page)
  const monday = (data: typeof before) => data.routine.workouts.find(({ id }) => id === data.routine.week[0])!
  const [one, two, three] = monday(before).exercises

  await page.getByRole('button', { name: `Options for ${one.name}` }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await page.getByRole('spinbutton', { name: 'Sets', exact: true }).fill('5')
  await page.getByRole('spinbutton', { name: 'Target weight' }).fill('47.5')
  await page.getByLabel('Notes').fill('Feet flat')
  await page.getByRole('button', { name: 'Save changes' }).click()
  expect(monday(await saved(page)).exercises[0]).toMatchObject({ sets: 5, weight: 47.5, notes: 'Feet flat' })

  await page.getByRole('button', { name: `Options for ${monday(before).name}` }).click()
  await page.getByRole('menuitem', { name: 'Change the order' }).click()
  const grip = page.getByRole('button', { name: new RegExp(`^Move ${one.name}`) })
  await grip.focus()
  await page.keyboard.press('ArrowDown')
  expect(monday(await saved(page)).exercises.slice(0, 3).map(({ id }) => id)).toEqual([two.id, one.id, three.id])

  // Drag the last of the three to the top.
  const from = (await page.getByRole('button', { name: new RegExp(`^Move ${three.name}`) }).boundingBox())!
  const to = (await page.getByRole('button', { name: new RegExp(`^Move ${two.name}`) }).boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2, (from.y + to.y) / 2, { steps: 6 })
  await page.mouse.move(to.x + to.width / 2, to.y + 4, { steps: 6 })
  await page.mouse.up()
  expect(monday(await saved(page)).exercises.slice(0, 3).map(({ id }) => id)).toEqual([three.id, two.id, one.id])
  await page.getByRole('button', { name: 'Done' }).click()

  await page.getByRole('button', { name: `Options for ${three.name}` }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  const after = await saved(page)
  expect(monday(after).exercises.map(({ id }) => id)).not.toContain(three.id)
  expect(after.training.history).toEqual(before.training.history)
  await page.getByRole('button', { name: 'Undo' }).last().click()
  expect(monday(await saved(page)).exercises.map(({ id }) => id)).toContain(three.id)
})

test('a day can be moved, changed and made a rest day', async ({ page }) => {
  await open(page, { path: '#/calendar' })
  const { routine } = await saved(page)
  const [monday, tuesday] = routine.week

  const changeDay = async (choice: string) => {
    await page.getByRole('button', { name: 'Change this day' }).click()
    await page.getByRole('menuitem', { name: choice }).click()
  }
  await changeDay('Move to another day')
  await page.getByRole('dialog').getByRole('button', { name: /Tomorrow/ }).click()
  expect((await saved(page)).routine.moves).toMatchObject({ '2026-12-21': tuesday, '2026-12-22': monday })
  await changeDay('Make it a rest day')
  await expect(page.getByRole('button', { name: 'Plan a workout' })).toBeVisible()
  expect((await saved(page)).routine.moves['2026-12-21']).toBeNull()
  // The weekly routine itself stays as it was.
  expect((await saved(page)).routine.week).toEqual(routine.week)
})

test('meals can be ticked, fitted to the goal and made from the food list', async ({ page }) => {
  await open(page, { path: '#/meals' })
  await page.getByRole('checkbox').first().check()
  await page.getByRole('button', { name: 'Fit the meals to my goal' }).click()
  await page.getByRole('button', { name: '500 ml' }).click()
  await page.getByRole('button', { name: 'Change Lunch' }).click()
  await page.getByRole('button', { name: 'Add your own meal' }).click()
  await page.getByRole('button', { name: 'Add foods from the list' }).click()
  await page.getByRole('searchbox', { name: 'Search a food' }).fill('2 chapathi')
  await page.getByRole('button', { name: 'Add Chapati, 2 pieces' }).click()
  await page.getByRole('searchbox', { name: 'Search a food' }).fill('paneer curry')
  await page.getByRole('button', { name: /^Add Paneer curry/ }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Save meal' }).click()
  await page.getByRole('button', { name: 'Done' }).click()

  const { meals, days } = await saved(page)
  const lunch = meals.slots.find(({ id }) => id === 'lunch')!
  expect(lunch.options.find(({ id }) => id === lunch.chosen)).toMatchObject({ title: 'Chapati', items: 'Chapati (2 pieces), Paneer curry (1 cup)', own: true })
  expect(days['2026-12-21']).toMatchObject({ water: 500 })
  expect(Object.keys(days['2026-12-21'].eaten)).toHaveLength(1)
})
