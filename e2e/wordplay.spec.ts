import { expect, test, type Page } from '@playwright/test'
import {
  correctionCards,
  dailyCircuit,
  gridPath,
  ladderPair,
  routes,
  words,
} from '../lib/wordplay'
import { GRIDS, SQUARES } from '../lib/wordplay-data'

async function word(page: Page, label: string, action: string, value: string) {
  await page.getByRole('textbox', { name: label, exact: true }).fill(value)
  await page.getByRole('button', { name: action, exact: true }).click()
}

async function answerClue(page: Page, clue: string, value: string) {
  await page.getByLabel('Crossword clue').selectOption(clue)
  await word(page, 'Clue answer', 'Fill clue', value)
}

test('workshop explores and shares valid routes; a saved ladder can be replayed and raced', async ({
  page,
}) => {
  await page.goto('/wordplay#workshop')
  await page.getByLabel('Goal word').fill('XXXX')
  await page.getByRole('button', { name: 'Check route' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await page.getByLabel('Goal word').fill('WARM')
  await page.getByRole('button', { name: 'Check route' }).click()
  await page.getByRole('button', { name: 'Explore shortest routes' }).click()
  expect(
    await page
      .getByRole('list', { name: 'Shortest routes' })
      .getByRole('listitem')
      .count(),
  ).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Share ladder' }).click()
  const share = await page
    .getByRole('textbox', { name: /ladder link/i })
    .inputValue()
  expect(new URL(share).searchParams.get('from')).toBe('COLD')
  await page.goto(share)
  await page.getByRole('button', { name: 'Play shared ladder' }).click()
  await expect(
    page.getByRole('heading', { name: 'Word ladder', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Route hint' }).click()
  await expect(page.getByText(/shortest legal route continues/)).toBeVisible()
  await word(page, 'Next word', 'Play word', 'CORD')
  await expect(
    page.getByRole('listitem').filter({ hasText: 'CORD' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('listitem').filter({ hasText: 'CORD' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Undo last word' }).click()
  await expect(
    page.getByRole('listitem').filter({ hasText: 'CORD' }),
  ).toHaveCount(0)
  for (const next of ['CORD', 'CARD', 'WARD', 'WARM'])
    await word(page, 'Next word', 'Play word', next)
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  const original = page.url()
  await page.getByRole('button', { name: 'Replay moves' }).click()
  await expect(page.getByText('Move 0 of 7')).toBeVisible()
  await page.getByRole('button', { name: 'Next move' }).click()
  await expect(page.getByText('Move 1 of 7')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Next word' })).toHaveCount(0)
  await page.goto(original)
  await page.getByRole('button', { name: 'Race this ghost' }).click()
  await expect(page.getByText(/first move to compare/)).toBeVisible()
  await word(page, 'Next word', 'Play word', 'CORD')
  await expect(page.getByText(/your ghost at move 1/)).toBeVisible()
  for (const next of ['CARD', 'WARD', 'WARM'])
    await word(page, 'Next word', 'Play word', next)
  await expect(page.getByText(/Final ghost comparison/)).toBeVisible()
})

test('strict deduction preserves duplicate-letter feedback and rejects incompatible guesses after reload', async ({
  page,
}) => {
  await page.goto('/wordplay')
  await page.getByLabel('Evidence-only guesses').check()
  await page.getByRole('button', { name: 'Play Letter detective' }).click()
  await word(page, 'Five-letter guess', 'Check guess', 'ALLEY')
  const row = page.getByRole('listitem', { name: 'Guess 1, ALLEY' })
  await expect(row).toContainText('L, elsewhere in the word')
  await expect(row).toContainText('L, no unused match')
  await page.reload()
  await expect(row).toBeVisible()
  await word(page, 'Five-letter guess', 'Check guess', 'BELLE')
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'conflicts with earlier letter evidence',
  )
  await word(page, 'Five-letter guess', 'Check guess', 'APPLE')
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  await expect(page.getByText(/1 of 1 board solved in 2 moves/)).toBeVisible()
})

test('crossing answers assist intersecting clues and create a playable personal correction deck', async ({
  page,
}) => {
  await page.goto('/wordplay')
  await page.getByRole('button', { name: 'Play Crossing clues' }).click()
  await answerClue(page, 'A1', 'DOG')
  await expect(
    page.getByText('That answer does not fit this clue.'),
  ).toBeVisible()
  await answerClue(page, 'A1', 'CAT')
  await expect(
    page.getByText('Row 1, column 1: C', { exact: true }),
  ).toBeAttached()
  await answerClue(page, 'D1', 'CAN')
  await answerClue(page, 'A2', 'AGO')
  await answerClue(page, 'A3', 'NEW')
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Correction deck' }).click()
  await expect(page.getByText('1 personal clue available')).toBeVisible()
  await page.getByRole('button', { name: 'Study three clues' }).click()
  const cards = correctionCards(
    [{ clue: SQUARES[0].across[0], answer: 'CAT' }],
    0,
  )
  for (const card of cards) {
    await expect(page.getByText(card.clue, { exact: true })).toBeVisible()
    await word(page, 'Card answer', 'Check answer', card.answer)
  }
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Round history' }).click()
  await page.getByLabel('Show rounds').selectOption('won')
  await expect(
    page.getByRole('link', { name: /Crossing clues.*won/ }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Correction deck.*won/ }),
  ).toBeVisible()
})

test('archived UTC circuit advances through all three playable boards and restores between stages', async ({
  page,
}) => {
  const date = Array.from({ length: 8 }, (_, i) => '2024-03-0' + (i + 1)).find(
    (day) => dailyCircuit(day, '2025-01-01')[0].mode === 'ladder',
  )!
  const [ladder, square, grid] = dailyCircuit(date, '2025-01-01')
  await page.goto('/wordplay')
  await page.getByLabel('Circuit date (UTC)').fill(date)
  await expect(
    page.getByText('Word ladder · Crossing clues · Letter trail'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Start circuit' }).click()
  for (const next of routes(...ladderPair(ladder)).paths[0].slice(1))
    await word(page, 'Next word', 'Play word', next)
  await expect(page.getByText('Board 2 of 3 · 1 solved')).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Crossing clues' }),
  ).toBeVisible()
  const rows = SQUARES[square.seed % SQUARES.length].rows
  for (const [i, row] of rows.entries())
    await answerClue(page, 'A' + (i + 1), row)
  await expect(page.getByText('Board 3 of 3 · 2 solved')).toBeVisible()
  const tiles = GRIDS[grid.seed % GRIDS.length]
  for (const value of [...words].filter((w) => gridPath(tiles, w)).slice(0, 4))
    await word(page, 'Trace word', 'Play word', value)
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  await expect(page.getByText(/3 of 3 boards solved/)).toBeVisible()
  await page.getByRole('link', { name: 'Round history' }).click()
  await expect(
    page.getByRole('link', {
      name: new RegExp('Daily circuit · ' + date + '.*won'),
    }),
  ).toBeVisible()
})

for (const [first, competing] of [
  ['HINT', 'HINT'],
  ['MINT', 'LINT'],
]) {
  test(
    'two open tabs reject a stale ' +
      competing +
      ' submission and preserve the winning branch',
    async ({ page, context }) => {
      await page.goto('/wordplay?from=TINT&to=HINT')
      await page.getByRole('button', { name: 'Play shared ladder' }).click()
      await expect(
        page.getByRole('heading', { name: 'Word ladder', exact: true }),
      ).toBeVisible()
      const second = await context.newPage()
      await second.goto(page.url())
      const tabs = [page, second]
      await Promise.all(
        tabs.map((tab, index) =>
          tab
            .getByRole('textbox', { name: 'Next word' })
            .fill(index === 0 ? first : competing),
        ),
      )

      const runId = new URL(page.url()).hash.slice('#run='.length)
      const acquired = Promise.withResolvers<void>()
      const release = Promise.withResolvers<void>()
      await page.exposeFunction('holdWordplayLock', () => {
        acquired.resolve()
        return release.promise
      })
      const lock = page.evaluate(
        (name) =>
          navigator.locks.request(name, () => {
            return (
              window as unknown as { holdWordplayLock(): Promise<void> }
            ).holdWordplayLock()
          }),
        'cafe:wordplay:v1:' + runId,
      )

      try {
        await Promise.race([acquired.promise, lock])
        // Queue the winning move first and hold both submissions on the same revision.
        for (const tab of tabs) {
          await tab
            .getByRole('textbox', { name: 'Next word' })
            .evaluate((input) => {
              const form = (input as HTMLInputElement).form
              if (!form) throw new Error('The board has no move form')
              form.requestSubmit()
            })
          await expect(
            tab.getByRole('group', { name: 'Board controls' }),
          ).toHaveAttribute('aria-busy', 'true')
        }
      } finally {
        release.resolve()
        await lock
      }

      const expected = [first]
      if (first !== 'HINT') {
        // LINT is legal after both TINT and MINT. It must never cross the revision boundary.
        await expect(second.getByRole('main').getByRole('alert')).toContainText(
          'Another tab already played',
        )
        for (const tab of tabs) {
          await expect(
            tab.getByRole('listitem').filter({ hasText: first }),
          ).toBeVisible()
          await expect(
            tab.getByRole('listitem').filter({ hasText: competing }),
          ).toHaveCount(0)
        }
        await word(page, 'Next word', 'Play word', 'HINT')
        expected.push('HINT')
      }

      for (const tab of tabs) {
        await expect(
          tab.getByRole('heading', { name: 'Round complete' }),
        ).toBeVisible()
        await expect(
          tab.getByText(
            expected.length === 1
              ? '1 of 1 board solved in 1 move.'
              : '1 of 1 board solved in 2 moves.',
          ),
        ).toBeVisible()
      }
      const recorded = await page.evaluate(
        (id) =>
          Object.entries(localStorage)
            .filter(([key]) => key.startsWith('cafe:wordplay:v1:move:'))
            .map(([, raw]) => JSON.parse(raw))
            .filter((move) => move.run === id)
            .sort((a, b) => a.at - b.at)
            .map((move) => move.input),
        runId,
      )
      expect(recorded).toEqual(expected)
    },
  )
}
