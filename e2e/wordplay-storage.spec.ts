import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const prefix = 'cafe:wordplay:v1:'

async function playWord(page: Page, word: string) {
  await page.getByRole('textbox', { name: 'Next word', exact: true }).fill(word)
  await page.getByRole('button', { name: 'Play word', exact: true }).click()
}

async function startShortLadder(page: Page) {
  await page.goto('/wordplay?from=COLD&to=CORD')
  await page.getByRole('button', { name: 'Play shared ladder' }).click()
  await expect(page).toHaveURL(/#run=/)
  await expect(page.getByRole('textbox', { name: 'Next word' })).toBeVisible()
}

test('legacy run and move reopen, and a committed move survives losing its localStorage mirror', async ({
  page,
}) => {
  const id = randomUUID()
  const moveId = randomUUID()
  const at = Date.now() - 60_000
  await page.goto('/desk')
  await page.evaluate(
    ({ prefix, id, moveId, at }) => {
      localStorage.setItem(
        prefix + 'run:' + id,
        JSON.stringify({
          id,
          at,
          title: 'Legacy ladder',
          puzzles: [{ mode: 'ladder', seed: 0, pair: ['COLD', 'CARD'] }],
        }),
      )
      localStorage.setItem(
        prefix + 'move:' + moveId,
        JSON.stringify({
          id: moveId,
          run: id,
          stage: 0,
          at: at + 10,
          input: 'CORD',
        }),
      )
    },
    { prefix, id, moveId, at },
  )
  await page.goto('/wordplay#run=' + id)
  await expect(
    page.getByRole('listitem').filter({ hasText: 'CORD' }),
  ).toBeVisible()
  await playWord(page, 'CARD')
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  const removed = await page.evaluate(
    ({ prefix, id }) => {
      const key = Object.keys(localStorage).find((key) => {
        if (!key.startsWith(prefix + 'move:')) return false
        const move = JSON.parse(localStorage.getItem(key)!)
        return move.run === id && move.input === 'CARD'
      })
      if (!key) return false
      localStorage.removeItem(key)
      return true
    },
    { prefix, id },
  )
  expect(removed).toBe(true)
  await page.reload()
  await expect(page.getByText('1 of 1 board solved in 2 moves.')).toBeVisible()
})

test('a new run opens from its URL in another tab and both tabs see the completed ladder', async ({
  page,
  context,
}) => {
  await startShortLadder(page)
  const other = await context.newPage()
  await other.goto(page.url())
  await playWord(other, 'CORD')
  await expect(
    other.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  await page.bringToFront()
  await expect(page.getByText('1 of 1 board solved in 1 move.')).toBeVisible()
})

test('when both stores are denied, invalid moves still give feedback and a round can finish for this visit', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException(
          'Local storage disabled in this context',
          'SecurityError',
        )
      },
    })
    Object.defineProperty(IDBFactory.prototype, 'open', {
      configurable: true,
      value() {
        throw new DOMException(
          'IndexedDB disabled in this context',
          'SecurityError',
        )
      },
    })
  })
  await startShortLadder(page)
  const status = page
    .getByRole('main')
    .getByRole('status')
    .filter({ hasText: /visit/i })
  await expect(status).toBeVisible()
  await playWord(page, 'ZZZZ')
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    /one letter|dictionary/i,
  )
  await playWord(page, 'CORD')
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  await expect(status).toBeVisible()
})
