import { test, expect } from '@playwright/test'
import { ROOMS } from '../lib/warehouse/rooms'

test('crate delivery supports keyboard, durable checkpoints, route branching, record racing and a portable replay', async ({
  page,
  browser,
}) => {
  await page.goto('/desk')
  await page.getByRole('link', { name: /Crate workshop/ }).click()
  const floor = page.getByRole('group', { name: 'Warehouse floor' })
  await floor.focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('button', { name: 'Set checkpoint' }).click()
  await expect(page.getByText('Checkpoint set after 1 move.')).toBeVisible()
  await page.getByRole('button', { name: 'Move up', exact: true }).click()
  await page.reload()
  await expect(page.getByText(/0 pushes · 2 moves/)).toBeVisible()
  await page.getByRole('button', { name: 'Restore checkpoint' }).click()
  await expect(page.getByText(/0 pushes · 1 move/)).toBeVisible()
  await page.getByRole('button', { name: 'Move right', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Delivery complete' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Undo move' }).click()
  await expect(page.getByRole('button', { name: 'Redo move' })).toBeEnabled()
  await page.getByRole('button', { name: 'Move up', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Redo move' })).toBeDisabled()
  await page.getByRole('button', { name: 'Race push record' }).click()
  await expect(page.getByText(/dashed ring shows your record/)).toBeVisible()
  await page.getByRole('button', { name: 'Watch push record' }).click()
  await page.getByRole('button', { name: 'Next replay move' }).click()
  await expect(page.getByText('Move 1 of 2 · 0 pushes')).toBeVisible()
  await page.getByRole('button', { name: 'Practice from this move' }).click()
  await page.getByRole('button', { name: 'Move right', exact: true }).click()
  await page.getByRole('button', { name: 'Share solved replay' }).click()
  const url = await page.getByLabel('Shareable link').inputValue()
  const receiver = await browser.newContext()
  try {
    const shared = await receiver.newPage()
    await shared.goto(url)
    await expect(
      shared.getByRole('img', { name: /^Replay position/ }),
    ).toBeVisible()
    await shared.getByRole('button', { name: 'Next replay move' }).click()
    await expect(shared.getByText('Move 1 of 2 · 0 pushes')).toBeVisible()
    await shared.getByRole('button', { name: 'Next replay move' }).click()
    await expect(
      shared.getByRole('button', { name: 'Practice from this move' }),
    ).toBeDisabled()
    await shared
      .getByRole('button', { name: 'Delivery routes', exact: true })
      .click()
    await expect(
      shared.getByRole('link', { name: /Counter service Open delivery/ }),
    ).toBeVisible()
  } finally {
    await receiver.close()
  }
})

test('crate planning searches legal pushes, selects a crate, and recreates a dated dispatch', async ({
  page,
}) => {
  await page.goto('/warehouse')
  await page.getByRole('button', { name: 'Find minimum pushes' }).click()
  await expect(page.getByText('Minimum remaining · 1 push')).toBeVisible()
  await page.getByText('Plan a single-crate delivery', { exact: true }).click()
  await page
    .getByRole('combobox', { name: 'Crate', exact: true })
    .selectOption({ label: 'row 3, column 4' })
  await page
    .getByRole('combobox', { name: 'Destination', exact: true })
    .selectOption({ label: 'row 3, column 5 · bay' })
  await page.getByRole('button', { name: 'Plan delivery' }).click()
  await page.getByRole('button', { name: 'Deliver selected crate' }).click()
  await expect(
    page.getByRole('heading', { name: 'Delivery complete' }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Delivery routes', exact: true })
    .click()
  await expect(
    page.getByRole('link', { name: /Counter service Delivered/ }),
  ).toBeVisible()
  await page.getByLabel('Dispatch date').fill('2024-02-29')
  await page.getByRole('link', { name: 'Open dispatch' }).click()
  await expect(
    page.getByRole('heading', { name: 'Dispatch · 2024-02-29' }),
  ).toBeVisible()
  const floor = page.getByRole('group', { name: 'Warehouse floor' })
  const crates = await floor
    .getByRole('button', { name: /^(Crate|Delivered crate) at/ })
    .evaluateAll((cells) =>
      cells.map((cell) => cell.getAttribute('aria-label')),
    )
  expect(crates).toHaveLength(2)
  await page.reload()
  for (const name of crates)
    await expect(
      floor.getByRole('button', { name: name!, exact: true }),
    ).toBeVisible()
  await page.goto('/warehouse?date=2024-02-31')
  await expect(
    page.getByRole('heading', { name: 'Unable to open this room' }),
  ).toBeVisible()
})
test('blueprint editor validates a painted room, preserves drafts, and publishes a playable shared level', async ({
  page,
}) => {
  await page.goto('/warehouse')
  await page.getByRole('button', { name: 'Build a room' }).click()
  await page.getByLabel('Room name').fill('Corner café')
  const notation = page.getByLabel('Board notation')
  await notation.fill('broken')
  await page.getByRole('button', { name: 'Verify blueprint' }).click()
  await expect(page.getByRole('status')).toContainText('rectangular board')
  await notation.fill(ROOMS[1].text)
  await page.getByLabel('Paint tile').selectOption('#')
  await page
    .getByRole('group', { name: 'Paint blueprint' })
    .getByRole('button', { name: 'Floor at row 2, column 2', exact: true })
    .click()
  await page.getByRole('button', { name: 'Rotate blueprint' }).click()
  const rotated = await notation.inputValue()
  await page.reload()
  await page.getByRole('button', { name: 'Build a room' }).click()
  await expect(notation).toHaveValue(rotated)
  await page.getByRole('button', { name: 'Verify blueprint' }).click()
  await expect(page.getByRole('status')).toContainText('Verified solution')
  await page.getByRole('button', { name: 'Share blueprint' }).click()
  const shared = await page.getByLabel('Shareable link').inputValue()
  const receiver = await page.context().browser()!.newContext()
  try {
    const independent = await receiver.newPage()
    await independent.goto(shared)
    await expect(
      independent.getByRole('heading', { name: 'Corner café' }),
    ).toBeVisible()
    await independent.getByRole('button', { name: 'Build a room' }).click()
    await expect(independent.getByLabel('Board notation')).toHaveValue(rotated)
  } finally {
    await receiver.close()
  }
  await page.getByRole('button', { name: 'Save verified room' }).click()
  await page.getByRole('link', { name: 'Open saved room' }).click()
  await expect(page.getByRole('heading', { name: 'Corner café' })).toBeVisible()
  await page.getByRole('button', { name: 'Find minimum pushes' }).click()
  await page.getByRole('button', { name: 'Play the next push' }).click()
  await expect(
    page.getByRole('heading', { name: 'Delivery complete' }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Delivery routes', exact: true })
    .click()
  await expect(page.getByRole('link', { name: 'Corner café' })).toBeVisible()
})

test('tap-to-walk avoids crates, and dead-square guidance identifies a blocked room', async ({
  page,
}) => {
  await page.goto('/warehouse')
  const floor = page.getByRole('group', { name: 'Warehouse floor' })
  await floor
    .getByRole('button', { name: 'Floor at row 2, column 2', exact: true })
    .click()
  await expect(
    floor.getByRole('button', { name: 'Porter at row 2, column 2' }),
  ).toBeVisible()
  await expect(
    page.getByText('0 pushes · 1 move · 0/1 delivered'),
  ).toBeVisible()
  const code = '######/#$---#/#-@.-#/#----#/######'
  await page.goto(
    '/warehouse?' + new URLSearchParams({ board: code }).toString(),
  )
  await page.getByRole('button', { name: 'Mark dead squares' }).click()
  await expect(
    page.getByText(/Stranded crate at row 2, column 2/),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Find minimum pushes' }).click()
  await expect(page.getByText(/This position cannot be solved/)).toBeVisible()
  await page.goto(
    '/warehouse?' +
      new URLSearchParams({ board: code, replay: 'DD' }).toString(),
  )
  await expect(
    page.getByText('This replay does not finish the shared room.'),
  ).toBeVisible()
})
