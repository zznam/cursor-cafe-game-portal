import { test, expect, type Page } from '@playwright/test'

function editor(page: Page) {
  return page.getByRole('region', { name: 'Selected collection' })
}
async function sampler(page: Page) {
  await page.goto('/collections')
  await page.getByRole('button', { name: 'Create café sampler' }).click()
  await expect(
    editor(page).getByRole('heading', { name: 'Café sampler' }),
  ).toBeVisible()
}

test('manual shelves combine favorites, filtered additions, custom order and archive recovery', async ({
  page,
}) => {
  await page.goto('/games')
  await page.getByRole('button', { name: 'Add 2048 to favorites' }).click()
  await page.goto('/collections')
  await page.getByRole('button', { name: 'New collection' }).click()
  await page.getByLabel('Collection name').fill('Shortlist')
  await page
    .getByRole('button', { name: 'Create collection', exact: true })
    .click()
  const shelf = editor(page)
  await shelf.getByRole('button', { name: 'Add browser favorites' }).click()
  await expect(
    shelf.getByRole('link', { name: '2048', exact: true }),
  ).toBeVisible()
  await shelf.getByLabel('Find games to add').fill('snake')
  await shelf.getByRole('button', { name: 'Add all matches (2)' }).click()
  const actionSnake = shelf
    .locator('ol li')
    .filter({ has: page.locator('a[href="/games/neon-snake"]') })
  const arcadeSnake = shelf
    .locator('ol li')
    .filter({ has: page.locator('a[href="/games/snake"]') })
  await expect(actionSnake.getByRole('link')).toBeVisible()
  await actionSnake.getByRole('button', { name: /^Move .* up$/ }).click()
  await expect(
    shelf.locator('ol li').first().getByRole('link'),
  ).toHaveAttribute('href', '/games/neon-snake')
  await arcadeSnake.getByRole('button', { name: /^Remove/ }).click()
  await expect(shelf.locator('ol li')).toHaveCount(2)
  await shelf.getByText('Manage collection', { exact: true }).click()
  await shelf.getByRole('button', { name: 'Archive collection' }).click()
  await page.getByText('Archived shelves (1)').click()
  await page.getByRole('button', { name: 'Restore Shortlist' }).click()
  await expect(
    shelf.locator('ol li').first().getByRole('link'),
  ).toHaveAttribute('href', '/games/neon-snake')
  await page.reload()
  await expect(shelf.locator('ol li')).toHaveCount(2)
})

test('recipe import previews, merges without duplicates, and keeps unavailable games out of play', async ({
  page,
}) => {
  await sampler(page)
  const shelf = editor(page)
  await shelf.getByText('Share collection recipe', { exact: true }).click()
  const original = JSON.parse(
    await shelf.getByLabel('Exported recipe').inputValue(),
  )
  await page.getByText('Import a recipe', { exact: true }).click()
  const recipeInput = page.getByRole('textbox', { name: /^Collection recipe/i })
  const importButton = page.getByRole('button', {
    name: 'Import collection',
    exact: true,
  })
  await recipeInput.fill('{}')
  await page.getByRole('button', { name: 'Preview import' }).click()
  await expect(page.locator('main').getByRole('alert')).toContainText(
    'version 1',
  )
  const recipe = {
    ...original,
    slugs: [...original.slugs, 'retired-game', '2048', '2048'],
  }
  for (let n = 0; n < 2; n++) {
    await recipeInput.fill(JSON.stringify(recipe))
    await page.getByRole('button', { name: 'Preview import' }).click()
    await importButton.click()
    await expect(recipeInput).toBeEnabled()
    await expect(recipeInput).toHaveValue('')
    await expect(importButton).toBeHidden()
    await expect(shelf.locator('ol li')).toHaveCount(6)
  }
  await expect(shelf.getByText('Unavailable in this catalog')).toBeVisible()
  await expect(shelf.getByRole('link', { name: 'retired-game' })).toHaveCount(0)
  await shelf.getByRole('link', { name: 'Plan a session' }).click()
  await expect(
    page.getByText(
      '1 unavailable game stays on the shelf and out of this queue.',
    ),
  ).toBeVisible()
  await expect(page.locator('ol li')).toHaveCount(5)
})

test('smart shelves can be searched, snapshotted, compared and merged with another shelf', async ({
  page,
}) => {
  await sampler(page)
  await page.getByRole('button', { name: 'New collection' }).click()
  await page.getByLabel('Collection name').fill('Live arcade')
  await page.getByLabel('Collection type').selectOption('smart')
  const form = page
    .locator('form')
    .filter({ has: page.getByLabel('Collection name') })
  await form.getByLabel('Category').selectOption('Arcade')
  await form.getByLabel('Touch friendly').check()
  await page
    .getByRole('button', { name: 'Create collection', exact: true })
    .click()
  const shelf = editor(page)
  await shelf.getByText('Smart shelf rules', { exact: true }).click()
  await expect(shelf.getByRole('combobox', { name: /^Category/ })).toHaveValue(
    'Arcade',
  )
  await shelf.getByRole('button', { name: 'Save editable snapshot' }).click()
  await expect(
    shelf.getByRole('heading', { name: 'Live arcade snapshot', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Find a shelf or game').fill('coffee connections')
  await page.getByRole('button', { name: /Café sampler.*4 games/ }).click()
  await page.getByLabel('Find a shelf or game').fill('')
  await shelf.getByText('Compare collections', { exact: true }).click()
  await shelf
    .getByLabel('Compare with')
    .selectOption({ label: 'Live arcade snapshot' })
  await expect(shelf.getByText(/Only in Live arcade snapshot/)).toBeVisible()
  await shelf
    .getByRole('button', {
      name: 'Add missing games from Live arcade snapshot',
    })
    .click()
  await expect(
    shelf.getByText('Only in Live arcade snapshot (0)'),
  ).toBeVisible()
})

test('session planner optimizes, shuffles, resumes an actual play and branches a finished session', async ({
  page,
}) => {
  await sampler(page)
  await editor(page).getByRole('link', { name: 'Plan a session' }).click()
  await page.getByLabel('Planning method').selectOption('budget')
  await page.getByLabel('Break length').selectOption('5')
  await page.getByLabel('Maximum games').selectOption('1')
  await expect(page.locator('ol li')).toHaveCount(1)
  await page.getByLabel('Touch games only').check()
  await page.getByLabel('New to me').check()
  await page.getByLabel('Planning method').selectOption('shuffle')
  const first = await page.locator('ol li strong').first().textContent()
  await page.getByRole('button', { name: 'Reshuffle queue' }).click()
  await expect(page.locator('ol li strong').first()).not.toHaveText(first!)
  await page.getByLabel('Planning method').selectOption('ordered')
  await page.getByRole('button', { name: 'Start session', exact: true }).click()
  await page.getByRole('button', { name: 'Move to end', exact: true }).click()
  await expect(
    page.getByRole('link', { name: 'Launch Pastry Blocks' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Skip this game' }).click()
  await expect(page.getByRole('status')).toHaveText('Skipped Pastry Blocks.')
  await page.reload()
  await page.getByRole('link', { name: 'Launch Cup Stack' }).click()
  await expect(page).toHaveURL(/\/games\/cup-stack/)
  await page.getByRole('button', { name: '▶ Play', exact: true }).click()
  await expect(page.locator('canvas')).toBeVisible()
  await page.locator('canvas').click()
  await page.goBack()
  await expect(page.getByText('1 of 4 games played')).toBeVisible()
  await page.getByRole('link', { name: 'Your shelves' }).click()
  await expect(
    editor(page).getByText('1 of 4 available games played'),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Session planner' }).click()
  await page.getByRole('button', { name: 'Finish session early' }).click()
  await page.getByRole('button', { name: 'Save session recap' }).click()
  await expect(page).toHaveURL(/view=history/)
  await expect(page.getByText(/1 rounds? started.*1 skipped/)).toBeVisible()
  await page
    .getByRole('button', { name: 'Plan unfinished games', exact: true })
    .click()
  await expect(page.getByText('0 of 3 games played')).toBeVisible()
  await page.getByRole('button', { name: 'Finish session early' }).click()
  await page.getByRole('button', { name: 'Save session recap' }).click()
  const original = page
    .locator('details')
    .filter({ has: page.getByText(/1 rounds? started.*1 skipped/) })
  await original.locator('summary').click()
  await original.getByRole('button', { name: 'Replay session' }).click()
  await expect(page.getByText('0 of 4 games played')).toBeVisible()
})

test('poor storage retains a usable tab and exports its recipes', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cafe:v1:collections')
        throw new DOMException('Full', 'QuotaExceededError')
      return original.call(this, key, value)
    }
  })
  await sampler(page)
  await expect(page.getByText(/Browser storage is unavailable/)).toBeVisible()
  await editor(page)
    .getByText('Share collection recipe', { exact: true })
    .click()
  await expect(editor(page).getByLabel('Exported recipe')).toHaveValue(
    /coffee-connections/,
  )
})
