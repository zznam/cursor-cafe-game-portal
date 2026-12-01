import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test('public records can be filtered, archived, shared and reopened without a score submission', async ({
  page,
}) => {
  await page.goto('/games/cup-stack')
  await page.getByRole('link', { name: 'Explore cabinet records' }).click()
  await expect(page).toHaveURL(/\/scoreboards\?view=cabinet&game=cup-stack$/)
  await expect(
    page.getByRole('heading', { name: 'Cup Stack', exact: true }),
  ).toBeVisible()
  await page.goto('/games/coffee-connections')
  await expect(
    page.getByRole('link', { name: 'Explore cabinet records' }),
  ).toHaveCount(0)
  await page.goto('/scoreboards?view=cabinet&game=coffee-connections')
  await expect(
    page.getByText(/This game does not publish scores/),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Browse ranked cabinets' }).click()
  await expect(
    page.getByRole('heading', { name: 'Cabinet records', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Arcade scoreboards' }),
  ).toBeVisible()
  await page.locator('summary').filter({ hasText: 'Record filters' }).click()
  await page.getByLabel('Record period').selectOption('week')
  await page.getByLabel('Week containing').fill('2024-06-19')
  await page
    .getByRole('combobox', { name: 'Category', exact: true })
    .selectOption('Puzzle')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page.getByText('Week of 2024-06-17 · UTC')).toBeVisible()
  const directory = page.getByRole('table', { name: 'Cabinet records table' })
  await directory.getByRole('link').first().click()
  await expect(
    page.getByRole('heading', { name: 'Score distribution' }),
  ).toBeVisible()
  const url = page.url()
  await expect(
    page.getByRole('link', { name: 'Play this cabinet' }),
  ).toHaveAttribute('href', /^\/games\//)
  await page.getByRole('spinbutton', { name: 'Target score' }).fill('0')
  await page.getByRole('button', { name: 'Check placement' }).click()
  await expect(page.getByText(/0 would place #\d+\./)).toBeVisible()
  await page.goto(url)
  await expect(page.getByText('Week of 2024-06-17 · UTC')).toBeVisible()
  await page.getByRole('link', { name: 'Record history', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Cabinet record history' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Find a name' }).click()
  await page
    .getByLabel('Find public names')
    .fill('missing-' + randomUUID().slice(0, 8))
  await page.getByRole('button', { name: 'Find names' }).click()
  await expect(
    page.getByText('No public names match this search.'),
  ).toBeVisible()
})

test('posted scores reach public name search, cabinet rankings, attempts, medal tables and rival scorecards', async ({
  page,
  request,
  baseURL,
}) => {
  const fixture =
    process.env.E2E_MOCK_DATABASE === 'true' ||
    process.env.E2E_SCOREBOARD_FIXTURE === 'true'
  test.skip(
    !fixture ||
      !baseURL ||
      !['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseURL).hostname),
    'Needs the local ephemeral SQL fixture.',
  )
  const suffix = randomUUID().slice(0, 7),
    first = 'Board A ' + suffix,
    second = 'Board B ' + suffix
  const response = await request.get('/api/games?search=Cup%20Stack')
  const games: { id: string; slug: string }[] = await response.json()
  const game = games.find((x) => x.slug === 'cup-stack')!
  expect(game).toBeTruthy()
  const best = Date.now()
  for (const [username, score] of [
    [first, best - 5],
    [first, best],
    [second, best],
  ] as const) {
    expect(
      (
        await request.post('/api/leaderboard/' + game.id, {
          headers: { Origin: new URL(baseURL!).origin },
          data: { username, score },
        })
      ).status(),
    ).toBe(201)
  }
  await page.goto('/scoreboards?view=names&q=' + encodeURIComponent(suffix))
  await page.getByRole('link', { name: first, exact: true }).click()
  const profile = page.getByRole('table', { name: 'Cabinet scorecard table' })
  await expect(
    profile.getByRole('row').filter({ hasText: 'Cup Stack' }),
  ).toContainText(best.toLocaleString('en-US'))
  await page
    .getByRole('link', { name: 'Personal best history', exact: true })
    .click()
  const timeline = page.getByRole('table', {
    name: 'Personal best history table',
  })
  await expect(timeline.getByRole('row')).toHaveCount(3)
  await expect(timeline.getByText('+5', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Compare a rival' }).click()
  await page.getByLabel('Rival name').fill(second)
  await page.getByRole('button', { name: 'Compare names' }).click()
  await expect(page.getByText(/0 wins · 1 tie · 0 losses/)).toBeVisible()
  await page.getByRole('link', { name: 'Cup Stack', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Cup Stack', exact: true }),
  ).toBeVisible()
  await page.locator('summary').filter({ hasText: 'Record filters' }).click()
  await page.getByLabel('Record period').selectOption('week')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  const ranking = page.getByRole('table', { name: 'Best scores table' })
  await expect(
    ranking.getByRole('columnheader', { name: 'Since last week' }),
  ).toBeVisible()
  const firstRow = ranking
    .getByRole('row')
    .filter({ has: page.getByRole('link', { name: first, exact: true }) })
  const secondRow = ranking
    .getByRole('row')
    .filter({ has: page.getByRole('link', { name: second, exact: true }) })
  await expect(firstRow).toHaveCount(1)
  await expect(firstRow.getByText('2 tied', { exact: true })).toBeVisible()
  await expect(firstRow.getByRole('cell').nth(2)).toHaveText('2')
  await expect(secondRow.getByRole('rowheader')).toHaveText(
    await firstRow.getByRole('rowheader').innerText(),
  )
  await page.getByRole('link', { name: 'Submissions', exact: true }).click()
  await expect(
    page
      .getByRole('table', { name: 'Submission feed table' })
      .getByRole('link', { name: second })
      .first(),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Medals', exact: true }).click()
  await expect(
    page.getByRole('table', { name: 'Medal standings table' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Closest races', exact: true }).click()
  await expect(
    page
      .getByRole('table', { name: 'Closest races table' })
      .getByRole('link', { name: 'Cup Stack' }),
  ).toBeVisible()
})
