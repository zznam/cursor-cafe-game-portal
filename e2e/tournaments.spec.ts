import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function setup(page: Page, names: string, format: string, title: string) {
  await page.goto('/tournaments')
  await page.getByLabel('Event name').fill(title)
  await page
    .getByRole('combobox', { name: 'Game', exact: true })
    .selectOption('breakout')
  await page
    .getByRole('combobox', { name: 'Format', exact: true })
    .selectOption(format)
  await page.getByLabel('Players in seed order').fill(names)
}
function match(page: Page, name: string) {
  return page.getByRole('article', { name, exact: true })
}
async function score(fixture: Locator, a: string, b: string) {
  await fixture
    .getByRole('button', { name: /^(Record result|Edit result)$/ })
    .click()
  await fixture.getByRole('spinbutton').nth(0).fill(a)
  await fixture.getByRole('spinbutton').nth(1).fill(b)
  await fixture.getByRole('button', { name: 'Save score' }).click()
}

test('knockout host advances seeds, records bronze, corrects a result and recovers the board', async ({
  page,
}) => {
  await setup(page, 'Alex\nBlair\nCasey\nDrew', 'knockout', 'Café Cup')
  await page.getByRole('button', { name: 'Start tournament' }).click()
  await expect(page.getByRole('link', { name: 'Play Breakout' })).toBeVisible()
  const semi = match(page, 'Round 1 · Match 1'),
    other = match(page, 'Round 1 · Match 2')
  await expect(semi.getByRole('heading')).toHaveText('Alex vs Drew')
  await score(semi, '3', '1')
  await score(other, '3', '1')
  const final = match(page, 'Championship'),
    bronze = match(page, 'Third-place match')
  await score(final, '2', '2')
  await expect(final.getByRole('alert')).toContainText('tiebreak')
  await final.getByRole('spinbutton').first().fill('3')
  await final.getByRole('button', { name: 'Save score' }).click()
  await score(bronze, '1', '3')
  await expect(page.getByText('Champion · Alex')).toBeVisible()
  await score(semi, '0', '2')
  await expect(final.getByRole('heading')).toHaveText('Drew vs Blair')
  await expect(
    final.getByRole('button', { name: 'Record result' }),
  ).toBeVisible()
  await expect(bronze.getByRole('heading')).toHaveText('Alex vs Casey')
  await page.getByRole('button', { name: 'Undo last score change' }).click()
  await expect(page.getByText('Champion · Alex')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Champion · Alex')).toBeVisible()

  const savedEvents = page.getByRole('combobox', {
    name: 'Saved event',
    exact: true,
  })
  const originalId = await savedEvents.inputValue()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up event' }).click()
  const file = await downloading
  const backup = await readFile((await file.path())!, 'utf8')
  await page.getByLabel('Restore event backup').setInputFiles({
    name: 'copy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backup),
  })
  await expect(page.getByRole('status')).toContainText(
    'restored as a separate event',
  )
  await expect(
    page
      .getByRole('combobox', { name: 'Saved event', exact: true })
      .locator('option'),
  ).toHaveCount(2)
  await expect(page.getByText('Champion · Alex')).toBeVisible()
  await page.getByLabel('Restore event backup').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'valid version',
  )
  await page.getByRole('button', { name: 'Set up rematch' }).click()
  await expect(page.getByLabel('Players in seed order')).toHaveValue(
    'Alex\nBlair\nCasey\nDrew',
  )
  await page.getByRole('button', { name: 'Start tournament' }).click()
  await expect(
    page.getByRole('heading', { name: 'Café Cup rematch' }),
  ).toBeVisible()
  await expect(
    page
      .getByRole('combobox', { name: 'Saved event', exact: true })
      .locator('option'),
  ).toHaveCount(3)
  await expect(page.getByText('Champion · Alex')).toHaveCount(0)
  await savedEvents.selectOption(originalId)
  await expect(page.getByText('Champion · Alex')).toBeVisible()
})

test('league host runs doubles, calls stations, prints an itinerary and sends the ladder to a playoff', async ({
  page,
}) => {
  await setup(page, 'A\nB\nC\nD\nE\nF', 'league', 'Doubles league')
  await page
    .getByRole('combobox', { name: 'Entrant type', exact: true })
    .selectOption('doubles')
  await page.getByLabel('Championship match between the top two').check()
  await page.getByLabel('Stations', { exact: true }).fill('2')
  await page.getByLabel('Local start time').fill('2026-12-02T12:00')
  await page.getByRole('button', { name: 'Start tournament' }).click()
  await page
    .getByRole('combobox', { name: 'Entrant itinerary', exact: true })
    .selectOption('1')
  await expect(page.getByRole('article')).toHaveCount(3)
  await expect(page.getByText('Itinerary for A + F')).toBeVisible()
  await page
    .getByRole('combobox', { name: 'Round sheet', exact: true })
    .selectOption('2')
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('article')).toContainText('Station 1')
  await page.emulateMedia({ media: 'print' })
  await expect(
    page.getByRole('button', { name: 'Print match sheet' }),
  ).toBeHidden()
  await expect(page.getByText('Itinerary for A + F')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  await page
    .getByRole('combobox', { name: 'Entrant itinerary', exact: true })
    .selectOption('all')
  await page
    .getByRole('combobox', { name: 'Round sheet', exact: true })
    .selectOption('all')
  await page
    .getByRole('combobox', { name: 'Match status', exact: true })
    .selectOption('ready')
  await expect(page.getByRole('article')).toHaveCount(3)
  await score(page.getByRole('article').first(), '1', '1')
  const toForfeit = page.getByRole('article').first()
  await toForfeit.getByRole('button', { name: 'Record result' }).click()
  await toForfeit.getByText('Forfeits and score removal').click()
  await toForfeit
    .getByRole('button', { name: /forfeits$/ })
    .first()
    .click()
  await score(page.getByRole('article').first(), '3', '1')
  await expect(match(page, 'Championship')).toBeVisible()
  await score(match(page, 'Championship'), '2', '1')
  await expect(page.getByText('Event complete')).toBeVisible()
  const csv = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download standings CSV' }).click()
  const file = await csv
  expect(await readFile((await file.path())!, 'utf8')).toContain('A + F')
  await page
    .getByRole('combobox', { name: 'Match status', exact: true })
    .selectOption('finished')
  await expect(page.getByRole('article')).toHaveCount(4)
})

test('Swiss host schedules a fresh round, tracks byes and removes a stale result', async ({
  page,
}) => {
  await setup(page, 'A\nB\nC\nD\nE', 'swiss', 'Weekend Swiss')
  await page
    .getByRole('combobox', { name: 'Winning score', exact: true })
    .selectOption('low')
  await page.getByLabel('Swiss rounds').fill('2')
  await page.getByRole('button', { name: 'Start tournament' }).click()
  await expect(page.getByText(/Lower score wins/)).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(3)
  await expect(page.getByText('E · Bye')).toBeVisible()
  await score(match(page, 'Round 1 · Match 1'), '10', '12')
  await score(match(page, 'Round 1 · Match 2'), '11', '16')
  await expect(page.getByRole('article')).toHaveCount(6)
  await page
    .getByRole('combobox', { name: 'Round sheet', exact: true })
    .selectOption('2')
  await expect(page.getByRole('article')).toHaveCount(3)
  await expect(page.getByText('E · Bye')).toHaveCount(0)
  await page
    .getByRole('combobox', { name: 'Round sheet', exact: true })
    .selectOption('1')
  const first = match(page, 'Round 1 · Match 1')
  await first.getByRole('button', { name: 'Edit result' }).click()
  await first.getByText('Forfeits and score removal').click()
  await first.getByRole('button', { name: 'Remove result' }).click()
  await page
    .getByRole('combobox', { name: 'Round sheet', exact: true })
    .selectOption('all')
  await expect(page.getByRole('article')).toHaveCount(3)
  await page.getByRole('button', { name: 'Undo last score change' }).click()
  await expect(page.getByRole('article')).toHaveCount(6)
})
