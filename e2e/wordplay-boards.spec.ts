import { expect, test, type Page } from '@playwright/test'
import { DOMINOES, GROUPS } from '../lib/wordplay-data'
import { cipherText } from '../lib/wordplay'

async function open(page: Page, name: string) {
  await page.goto('/wordplay')
  await page.getByRole('button', { name: 'Play ' + name, exact: true }).click()
  const board = page.getByRole('region', { name, exact: true })
  await expect(board).toBeVisible()
  return board
}
async function finished(page: Page, name: string) {
  await expect(
    page.getByRole('heading', { name: 'Round complete' }),
  ).toBeVisible()
  const board = page.getByRole('region', { name, exact: true })
  await expect(board.getByRole('button')).toHaveCount(0)
  await expect(board.getByRole('textbox')).toHaveCount(0)
  await expect(board.getByRole('combobox')).toHaveCount(0)
}
test('pangram wheel combines tapped letters and typed words, keeps invalid drafts and requires a pangram', async ({
  page,
}) => {
  const board = await open(page, 'Pangram wheel')
  const word = board.getByRole('textbox', { name: 'Wheel word' })
  for (const c of 'DARE')
    await board
      .getByRole('button', { name: new RegExp('^Add ' + c + '(?:,|$)') })
      .click()
  await expect(word).toHaveValue('DARE')
  await board.getByRole('button', { name: 'Play word' }).click()
  await expect(
    board.getByRole('listitem').filter({ hasText: 'DARE' }),
  ).toBeVisible()
  await word.fill('ROAD')
  await word.press('Enter')
  await expect(board.getByRole('listitem')).toHaveCount(2)
  await word.fill('ROAD')
  await word.press('Enter')
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'already',
  )
  await expect(word).toHaveValue('ROAD')
  await word.fill('ROASTED')
  await word.press('Enter')
  await finished(page, 'Pangram wheel')
  await expect(board.getByRole('listitem')).toHaveCount(3)
})
test('four of a kind provides one-away feedback, keeps the selection editable and removes solved families', async ({
  page,
}) => {
  const title = 'Four of a kind',
    board = await open(page, title)
  const tile = (name: string) =>
    board.getByRole('button', { name, exact: true })
  const check = tile('Check family')
  for (const word of ['MOCHA', 'LATTE', 'ESPRESSO', 'HARP'])
    await tile(word).click()
  await expect(tile('MOCHA')).toHaveAttribute('aria-pressed', 'true')
  await check.click()
  await expect(board.getByRole('status')).toContainText('One word away')
  await tile('HARP').click()
  await tile('AMERICANO').click()
  await check.click()
  await expect(
    board.getByText('Coffee drinks', { exact: true }).first(),
  ).toBeVisible()
  await expect(tile('MOCHA')).toHaveCount(0)
  for (const [name, ...words] of GROUPS[0].slice(1)) {
    for (const word of words) await tile(word).click()
    await check.click()
    await expect(board.getByText(name, { exact: true }).first()).toBeVisible()
  }
  await finished(page, title)
  await expect(board.getByText(/4 of 4 families solved/)).toContainText(
    '1 of 4 mistakes',
  )
})
test('cryptogram permits reversible assignments, rejects duplicates, and solves the decoded phrase', async ({
  page,
}) => {
  const title = 'Café cryptogram',
    board = await open(page, title)
  const { code, plain } = cipherText({ mode: 'cipher', seed: 0 })
  const mapping = new Map(
    [...code].flatMap((c, i) => (c === ' ' ? [] : [[c, plain[i]] as const])),
  )
  const [[a, answer], [b]] = mapping
  const letter = board.getByRole('combobox', { name: 'Encoded letter' })
  const input = board.getByRole('textbox', { name: 'Replacement letter' })
  async function assign(encoded: string, replacement: string) {
    await letter.selectOption(encoded)
    await input.fill(replacement)
    await input.press('Enter')
  }
  await assign(a, answer)
  await expect(
    board.getByRole('listitem').filter({ hasText: a + ' → ' + answer }),
  ).toBeVisible()
  await assign(b, answer)
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'already assigned',
  )
  await letter.selectOption(a)
  await board.getByRole('button', { name: 'Clear assignment' }).click()
  await expect(board.getByRole('listitem')).toHaveCount(0)
  let count = 0
  for (const [encoded, correct] of mapping) {
    await assign(encoded, correct)
    await expect(board.getByRole('listitem')).toHaveCount(++count)
  }
  await finished(page, title)
})
test('letter trail validates a real pointer path, supports keyboard and typed alternatives, and replays read-only', async ({
  page,
  isMobile,
}) => {
  const title = 'Letter trail',
    board = await open(page, title)
  const group = board.getByRole('group', { name: 'Letter trail grid' })
  const tile = (index: number) => group.getByRole('button').nth(index)
  if (isMobile) {
    for (const index of [0, 1, 4]) await tile(index).tap()
  } else {
    await tile(0).scrollIntoViewIfNeeded()
    const centers = await Promise.all(
      [0, 1, 4].map(async (i) => {
        const box = await tile(i).boundingBox()
        if (!box) throw Error('Trail tile disappeared')
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      }),
    )
    await page.mouse.move(centers[0].x, centers[0].y)
    await page.mouse.down()
    for (const point of centers.slice(1))
      await page.mouse.move(point.x, point.y, { steps: 6 })
    await page.mouse.up()
  }
  await expect(board.getByText('CAR', { exact: true })).toBeVisible()
  await board.getByRole('button', { name: 'Play trail' }).click()
  await expect(board.getByRole('listitem')).toHaveCount(1)
  await tile(1).focus()
  await tile(1).press('Space')
  await tile(6).focus()
  await tile(6).press('Space')
  await expect(board.getByText(/Choose a neighboring tile/)).toBeVisible()
  for (const i of [4, 6]) await tile(i).press('Enter')
  await board.getByRole('button', { name: 'Play trail' }).click()
  await expect(board.getByRole('listitem')).toHaveCount(2)
  const input = board.getByRole('textbox', { name: 'Trace word' })
  for (const [index, word] of ['CARE', 'TEA'].entries()) {
    await input.fill(word)
    await input.press('Enter')
    await expect(board.getByRole('listitem')).toHaveCount(index + 3)
  }
  await finished(page, title)
  await page.getByRole('button', { name: 'Replay moves' }).click()
  await expect(page.getByText('Move 0 of 4')).toBeVisible()
  await expect(board.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Next move' }).click()
  await expect(board.getByRole('listitem')).toHaveText(['CAR'])
})
test('word dominoes expose legal followers, undo a choice, and complete a full chain', async ({
  page,
}) => {
  const title = 'Word dominoes',
    board = await open(page, title)
  const tile = (name: string) =>
    board.getByRole('button', { name, exact: true })
  await tile('CUP').click()
  await expect(tile('PEAR')).toBeEnabled()
  await expect(tile('TEA')).toBeDisabled()
  await tile('Undo last tile').click()
  await expect(board.getByRole('listitem')).toHaveCount(0)
  let n = 0
  for (const word of DOMINOES[0]) {
    await tile(word).click()
    await expect(board.getByRole('listitem')).toHaveCount(++n)
  }
  await finished(page, title)
  await expect(board.getByRole('listitem')).toHaveText(DOMINOES[0])
})
