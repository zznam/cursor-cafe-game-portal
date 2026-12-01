import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { dailyChallenge } from '../lib/daily'
import { utcDate, DAY_MS } from '../lib/play-journal'
import { makeArchive } from '../lib/journal-archive'
import type { Activity } from '../lib/passport'

test('player desk links all stations; recommendations, taste votes, snoozes and daily draws survive visits', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('link', { name: 'Player desk', exact: true })
    .first()
    .click()
  await expect(
    page.getByRole('heading', { name: 'Player desk', exact: true }),
  ).toBeVisible()
  for (const path of [
    '/wordplay', '/warehouse', '/tournaments', '/scoreboards',
    '/collections', '/challenges', '/discover', '/journal',
  ])
    await expect(page.locator(`main a[href="${path}"]`)).toBeVisible()
  await page.getByRole('link', { name: /Discovery desk/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Recommended cabinets' }),
  ).toBeVisible()
  const snooze = page
    .getByRole('button', { name: /^Snooze .* for a week$/ })
    .first()
  const title = (await snooze.getAttribute('aria-label'))!.replace(
    /^Snooze | for a week$/g,
    '',
  )
  await snooze.click()
  await page.reload()
  await expect(
    page.getByRole('button', { name: `Restore ${title}`, exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: `Restore ${title}`, exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Taste training', exact: true })
    .click()
  const vote = page.getByRole('button', { name: /^Prefer / }).first()
  await vote.click()
  await expect(page.getByText('Review votes (1)')).toBeVisible()
  await page.reload()
  await page
    .getByRole('button', { name: 'Taste training', exact: true })
    .click()
  await page.getByText('Review votes (1)').click()
  await page.getByRole('button', { name: 'Undo vote' }).click()
  await expect(page.getByText('Review votes (1)')).toHaveCount(0)
  await page
    .getByRole('button', { name: 'Discovery draw', exact: true })
    .click()
  const draw = page.getByRole('button', { name: 'Draw a cabinet' })
  await draw.click()
  const first = await page.locator('main article h3').innerText()
  await draw.click()
  await expect(page.locator('main article h3')).not.toHaveText(first)
  await page.reload()
  await page
    .getByRole('button', { name: 'Discovery draw', exact: true })
    .click()
  await page.getByText('Today’s draws (2)').click()
  await expect(page.locator('details a')).toHaveCount(2)
})

test('comparison links reconstruct a valid lineup, and similarities and unplayed cabinets launch real games', async ({
  page,
}) => {
  await page.goto('/discover?compare=snake,unknown,2048,snake')
  await expect(
    page.getByRole('table', { name: 'Selected game comparison' }),
  ).toBeVisible()
  await expect(
    page.getByRole('columnheader', { name: '2048', exact: true }),
  ).toHaveCount(1)
  await page.getByRole('button', { name: 'Differences only' }).click()
  await expect(
    page.getByRole('rowheader', { name: 'Your plays', exact: true }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Similar games', exact: true }).click()
  await page
    .getByRole('combobox', { name: 'Reference game' })
    .selectOption('coffee-connections')
  await expect(page.locator('main article').first()).toContainText('In common:')
  await page.getByRole('button', { name: 'Explore', exact: true }).click()
  await page.getByRole('button', { name: /^Puzzle ·/ }).click()
  await page.getByRole('link', { name: 'Play 2048', exact: true }).click()
  await expect(page).toHaveURL(/\/games\/2048$/)
})

test('journal imports a preview, joins records, compares rounds, searches notes and exports filtered CSV', async ({
  page,
}) => {
  const now = Date.now() - 60 * 60 * 1000
  let officialTime = now - DAY_MS
  while (dailyChallenge(utcDate(officialTime)).slug !== 'coffee-connections')
    officialTime -= DAY_MS
  const date = utcDate(officialTime)
  const start = (run: string, at: number, practice: boolean): Activity => ({
    version: 1,
    run,
    id: run + ':start',
    slug: 'coffee-connections',
    title: 'Coffee Connections',
    category: 'Puzzle',
    kind: 'start',
    at: new Date(at).toISOString(),
    daily: { date, practice },
  })
  const end = (s: Activity, score: number): Activity => ({
    ...s,
    id: s.run + ':result',
    kind: 'result',
    at: new Date(Date.parse(s.at) + 5000).toISOString(),
    result: { score, label: score + ' rotations' },
  })
  const one = start('journal-first', officialTime, false),
    two = start('journal-second', now, true)
  const data = Buffer.from(
    JSON.stringify(makeArchive([one, end(one, 15), two, end(two, 8)], [])),
  )
  await page.goto('/journal')
  await page.getByRole('button', { name: 'Backup', exact: true }).click()
  const input = page.getByLabel('Preview journal file')
  await input.setInputFiles({
    name: 'arcade.json',
    mimeType: 'application/json',
    buffer: data,
  })
  await expect(
    page.getByText('4 new activity records', { exact: false }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Merge missing records' }).click()
  await expect(page.getByRole('status')).toHaveText(/Restored 4/)
  await input.setInputFiles({
    name: 'again.json',
    mimeType: 'application/json',
    buffer: data,
  })
  await expect(
    page.getByRole('button', { name: 'Merge missing records' }),
  ).toBeDisabled()
  await page.getByRole('button', { name: 'Rounds', exact: true }).click()
  await page.getByRole('button', { name: 'Add note' }).first().click()
  await page
    .getByRole('textbox', { name: 'Note for Coffee Connections' })
    .fill('Corner first')
  await page.getByRole('button', { name: 'Save note' }).click()
  await page
    .getByRole('textbox', { name: 'Round or note search' })
    .fill('corner')
  await expect(page.getByText('1 matching round')).toBeVisible()
  const csvDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export filtered CSV' }).click()
  const file = await csvDownload
  expect(await readFile((await file.path())!, 'utf8')).toContain('Corner first')
  await page.getByRole('button', { name: 'Calendar', exact: true }).click()
  if (date.slice(0, 7) !== utcDate(Date.now()).slice(0, 7))
    await page.getByRole('button', { name: 'Previous month' }).click()
  await page
    .getByRole('button', { name: `${date}: 1 round, 1 finished` })
    .click()
  await expect(
    page.getByText('15 rotations', { exact: false }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Sittings', exact: true }).click()
  await expect(page.locator('main details')).toHaveCount(2)
  await page.getByRole('button', { name: 'Performance', exact: true }).click()
  await expect(
    page.getByText('Second round ranks higher.', { exact: false }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Records only' }).click()
  await expect(page.getByText(/Current best: 8 rotations/)).toBeVisible()
  await page
    .getByRole('button', { name: 'Daily practice', exact: true })
    .click()
  await expect(page.getByRole('link', { name: 'Open puzzle' })).toHaveAttribute(
    'href',
    `/daily?date=${date}`,
  )
  await expect(page.getByRole('cell', { name: '8 rotations' })).toBeVisible()
  await page.getByRole('link', { name: 'Open puzzle' }).click()
  await expect(
    page
      .locator('section')
      .getByRole('heading', { name: 'Coffee Connections', exact: true }),
  ).toBeVisible()
  await page.goto('/journal')
  await expect(page.getByText('Corner first', { exact: true })).toBeVisible()
})

test('simultaneous discovery draws from two tabs produce two distinct cabinets', async ({
  context,
  page,
}) => {
  const second = await context.newPage()
  for (const tab of [page, second]) {
    await tab.goto('/discover')
    await tab
      .getByRole('button', { name: 'Discovery draw', exact: true })
      .click()
  }
  await Promise.all(
    [page, second].map((tab) =>
      tab.getByRole('button', { name: 'Draw a cabinet' }).click(),
    ),
  )
  for (const tab of [page, second]) {
    await expect(tab.getByText('Today’s draws (2)')).toBeVisible()
  }
  expect(await page.locator('main article h3').innerText()).not.toEqual(
    await second.locator('main article h3').innerText(),
  )
})
