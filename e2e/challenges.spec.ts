import { test, expect, type Page } from '@playwright/test'
import { plan, sharePlan, stage } from '../lib/challenges'

async function playGame(page: Page, title: string) {
  await page.getByRole('link', { name: 'Play ' + title, exact: true }).click()
  await page.getByRole('button', { name: '▶ Play', exact: true }).click()
  await expect(page.locator('canvas')).toBeVisible()
  // The first action goes through the actual café scene and emits a passport start.
  await page.locator('canvas').click()
}

test('skip to content focuses the challenge without leaving its deep link', async ({ page }) => {
  await page.goto('/challenges#build')
  const routeName = page.getByLabel('Route name')
  await expect(routeName).toBeVisible()
  await routeName.fill('Keyboard relay')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await skip.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page).toHaveURL(/\/challenges#build$/)
  await expect(routeName).toHaveValue('Keyboard relay')
})

test('authored relay advances with actual games, survives reload and supports checkpoint forks and ghost races', async ({
  page,
}) => {
  await page.goto('/challenges#build')
  await expect(
    page.getByRole('checkbox', { name: 'Neon Snake · Arcade', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('checkbox', { name: 'Neon Snake · Action', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Route name').fill('Two café stops')
  await page.getByRole('checkbox', { name: 'Cup Stack', exact: true }).check()
  await page.getByRole('button', { name: 'Add stage', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Cup Stack', exact: true }).uncheck()
  await page.getByRole('checkbox', { name: 'Sugar Orbit', exact: true }).check()
  await page.getByRole('button', { name: 'Add stage', exact: true }).click()
  await page.getByRole('button', { name: 'Preview route', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Two café stops' }),
  ).toBeVisible()
  const blueprint = page.url()
  await page.getByRole('button', { name: 'Start personal run' }).click()
  await expect(page).toHaveURL(/#run=/)
  const original = page.url()
  await playGame(page, 'Cup Stack')
  await page.goto(original)
  await expect(page.getByText('Stage 2 of 2', { exact: true })).toBeVisible()
  await playGame(page, 'Sugar Orbit')
  await page.goto(original)
  await expect(page.getByText(/Completed in /)).toBeVisible()
  await page.getByRole('button', { name: 'Race this ghost' }).click()
  await expect(page.getByText(/Current stage · Ghost split/)).toBeVisible()
  await page.goto(original)
  await page.getByRole('button', { name: 'Fork from stage 2' }).click()
  await expect(page.getByText('Checkpoint run from stage 2.')).toBeVisible()
  await page.getByRole('button', { name: 'Retire run' }).click()
  await page.getByRole('button', { name: 'Retry this run' }).click()
  await expect(page.getByText('Checkpoint run from stage 2.')).toBeVisible()
  await page.getByRole('link', { name: 'Run history', exact: true }).click()
  await page.getByLabel('Show runs').selectOption('completed')
  await expect(page.getByRole('link', { name: /Two café stops/ })).toHaveCount(
    1,
  )
  await page.getByRole('link', { name: 'House routes', exact: true }).click()
  await page.getByLabel('Challenge link or code').fill('not a valid route!')
  await page.getByRole('button', { name: 'Import blueprint' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'complete',
  )
  await page.getByLabel('Challenge link or code').fill(blueprint)
  await page.getByRole('button', { name: 'Import blueprint' }).click()
  await expect(
    page.getByRole('heading', { name: 'Two café stops' }),
  ).toBeVisible()
})

test('date archive and personalized generators preview playable blueprints, with a recovery path for impossible budgets', async ({
  page,
}) => {
  await page.goto('/challenges')
  await page.getByLabel('Archive date').fill('2025-11-02')
  await page.getByRole('button', { name: 'Open dated route' }).click()
  await expect(
    page.getByRole('heading', { name: 'Archive • 2025-11-02' }),
  ).toBeVisible()
  const dates = page.locator('ol li p')
  const previous = await dates.allTextContents()
  await page.getByRole('link', { name: 'House routes', exact: true }).click()
  await page.getByLabel('Archive date').fill('2025-11-03')
  await page.getByRole('button', { name: 'Open dated route' }).click()
  await expect(
    page.getByRole('heading', { name: 'Archive • 2025-11-03' }),
  ).toBeVisible()
  expect(await dates.allTextContents()).not.toEqual(previous)
  await page.getByRole('link', { name: 'Route generator', exact: true }).click()
  await page.getByLabel('Available minutes').fill('0')
  await page.getByRole('button', { name: 'Generate break route' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'budget',
  )
  await page.getByLabel('Available minutes').fill('12')
  await page
    .getByRole('combobox', { name: 'Genre', exact: true })
    .selectOption('Puzzle')
  await page.getByLabel('Touch-friendly only').check()
  await page.getByRole('button', { name: 'Generate break route' }).click()
  await expect(
    page.getByRole('heading', { name: '12-minute Puzzle route' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Route generator', exact: true }).click()
  await page.getByRole('button', { name: 'Generate training route' }).click()
  await expect(
    page.getByRole('heading', { name: 'Your training route' }),
  ).toBeVisible()
  await expect(page.locator('ol li')).toHaveCount(3)
})

test('score contracts and attempt budgets update across tabs using validated passport evidence', async ({
  page,
  context,
}) => {
  const design = plan(
    'Precision trial',
    [stage('score', ['coffee-connections'], 1, 4)],
    null,
    1,
  )
  await page.goto('/challenges#route=' + sharePlan(design))
  await page.getByRole('button', { name: 'Start personal run' }).click()
  await expect(
    page.getByRole('heading', {
      name: 'Score 4 or less in Coffee Connections • 1 qualifying results',
    }),
  ).toBeVisible()
  const url = page.url()
  const other = await context.newPage()
  await other.goto(url)
  await expect(
    other.getByRole('link', { name: 'Play Coffee Connections' }),
  ).toBeVisible()
  // Imported passport events use the normal immutable storage format and native cross-tab notifications.
  await page.evaluate(() => {
    const run = crypto.randomUUID(),
      at = new Date().toISOString()
    for (const kind of ['start', 'result']) {
      const row = {
        version: 1,
        id: run + ':' + kind,
        run,
        kind,
        at,
        slug: 'coffee-connections',
        title: 'Coffee Connections',
        category: 'Puzzle',
        ...(kind === 'result'
          ? { result: { score: 5, label: '5 rotations' } }
          : {}),
      }
      localStorage.setItem('cafe:v1:activity:' + row.id, JSON.stringify(row))
    }
  })
  await expect(
    other.getByText('out of attempts', { exact: true }),
  ).toBeVisible()
  await other.getByRole('button', { name: 'Retry this run' }).click()
  await expect(other.getByText('active', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Run history', exact: true }).click()
  await expect(page.getByRole('link', { name: /Precision trial/ })).toHaveCount(
    2,
  )
  await other.close()
})

test('an unfinished final attempt remains recoverable after reload or retirement', async ({
  page,
}) => {
  const design = plan(
    'Final attempt',
    [stage('finish', ['cup-stack'])],
    null,
    1,
  )
  await page.goto('/challenges#route=' + sharePlan(design))
  await page.getByRole('button', { name: 'Start personal run' }).click()
  await expect(page).toHaveURL(/#run=/)
  const runUrl = page.url()
  await playGame(page, 'Cup Stack')
  await page.goto(runUrl)
  await expect(page.getByText(/Your final attempt is still open/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/Your final attempt is still open/)).toBeVisible()
  await page.getByRole('button', { name: 'Retire run' }).click()
  await page.reload()
  await expect(page.getByText('retired', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Retry this run' }).click()
  await expect(page.getByRole('link', { name: 'Play Cup Stack' })).toBeVisible()
  await expect(page.getByText(/0 of 1 attempts used/)).toBeVisible()
})
