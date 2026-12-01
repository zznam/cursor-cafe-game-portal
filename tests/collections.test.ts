import test from 'node:test'
import assert from 'node:assert/strict'
import {
  changeQueue,
  compareShelves,
  distinctName,
  fitBudget,
  fromFavorites,
  importRecipe,
  matches,
  move,
  newSession,
  parseRecipe,
  recipeFor,
  searchShelves,
  sessionReport,
  shelfSlugs,
  shuffled,
  unique,
  type Shelf,
  type ShelfGame,
} from '../lib/collections'
import type { Activity } from '../lib/passport'

const id = 'a0000000-0000-4000-8000-000000000001'
const otherId = 'a0000000-0000-4000-8000-000000000002'
const games: ShelfGame[] = [
  {
    slug: 'long',
    title: 'Long Game',
    category: 'Arcade',
    mood: 'Relaxed',
    sessionMinutes: 6,
    touch: true,
  },
  {
    slug: 'four',
    title: 'Four',
    category: 'Puzzle',
    mood: 'Focused',
    sessionMinutes: 4,
    touch: true,
  },
  {
    slug: 'five',
    title: 'Five',
    category: 'Puzzle',
    mood: 'Relaxed',
    sessionMinutes: 5,
    touch: true,
  },
  {
    slug: 'fast',
    title: 'Fast',
    category: 'Arcade',
    mood: 'Energetic',
    sessionMinutes: 3,
    touch: false,
  },
  {
    slug: 'two',
    title: 'Short Break',
    category: 'Arcade',
    mood: 'Relaxed',
    sessionMinutes: 2,
    touch: true,
  },
  {
    slug: 'unknown',
    title: 'Untimed',
    category: 'Puzzle',
    mood: 'Relaxed',
    touch: true,
  },
].map((game) => ({
  ...game,
  id: game.slug + '-id',
  thumbnailUrl: '/games/placeholder.svg',
}))
const none = new Set<string>()
const shelf: Shelf = {
  id,
  version: 1,
  kind: 'manual',
  name: 'Tea break',
  slugs: ['four', 'long', 'retired'],
  archived: false,
}
const smart: Shelf = {
  id: otherId,
  version: 1,
  kind: 'smart',
  name: 'Pocket puzzles',
  rules: { category: 'Puzzle', touch: true, unplayed: true },
  archived: false,
}

test('manual order, snapshots and retired titles survive unique additions, moves and portable export', () => {
  assert.deepEqual(
    unique(['four', 'long', 'four', 'retired']),
    shelfSlugs(shelf, games, none),
  )
  assert.deepEqual(move(shelf.slugs, 'long', -1), ['long', 'four', 'retired'])
  assert.equal(move(shelf.slugs, 'four', -1), shelf.slugs)
  assert.equal(move(shelf.slugs, 'absent', 1), shelf.slugs)
  assert.deepEqual(parseRecipe(JSON.stringify(recipeFor(shelf))), {
    version: 1,
    kind: 'manual',
    name: 'Tea break',
    slugs: shelf.slugs,
  })
  assert.equal(distinctName([shelf], ' Tea break '), 'Tea break (2)')
  const snapshot: Shelf = { ...shelf, slugs: shelfSlugs(smart, games, none) }
  assert.deepEqual(shelfSlugs(snapshot, games, new Set(['five'])), [
    'four',
    'five',
    'unknown',
  ])
})

test('catalog rules, favorites, bulk selection, and dynamic smart membership use current facts', () => {
  assert.deepEqual(
    fromFavorites('["retired-id","long-id","four-id","long-id"]', games),
    ['long', 'four'],
  )
  assert.deepEqual(fromFavorites('{', games), [])
  assert.deepEqual(shelfSlugs(smart, games, new Set(['four'])), [
    'five',
    'unknown',
  ])
  assert.deepEqual(
    games
      .filter((game) =>
        matches(
          game,
          { mood: 'Relaxed', touch: true, maxMinutes: 5, unplayed: true },
          new Set(['five']),
          'break',
        ),
      )
      .map((game) => game.slug),
    ['two'],
  )
  assert.deepEqual(
    games
      .filter((game) => matches(game, { maxMinutes: 3 }, none))
      .map((game) => game.slug),
    ['fast', 'two'],
  )
})

test('collection search, comparison and union distinguish shared membership and preserve source order', () => {
  assert.deepEqual(
    searchShelves([shelf, smart], games, none, 'pock').map((s) => s.id),
    [otherId],
  )
  assert.deepEqual(
    searchShelves([shelf, smart], games, none, 'long game').map((s) => s.id),
    [id],
  )
  assert.deepEqual(
    searchShelves([shelf, smart], games, none, 'retired').map((s) => s.id),
    [id],
  )
  const diff = compareShelves(shelf.slugs, shelfSlugs(smart, games, none))
  assert.deepEqual(diff, {
    shared: ['four'],
    onlyLeft: ['long', 'retired'],
    onlyRight: ['five', 'unknown'],
  })
  assert.deepEqual(unique([...shelf.slugs, ...diff.onlyRight]), [
    'four',
    'long',
    'retired',
    'five',
    'unknown',
  ])
})

test('recipe validation and conflict-aware reconciliation preserve local choices and recover archived shelves', () => {
  const recipe = parseRecipe(
    '{"version":1,"name":" TEA BREAK ","kind":"manual","slugs":["long","five","five"]}',
  )
  const merged = importRecipe([{ ...shelf, archived: true }], recipe, otherId)
  assert.equal(merged.id, id)
  assert.equal(merged.shelves[0].archived, false)
  assert.deepEqual(shelfSlugs(merged.shelves[0], games, none), [
    'four',
    'long',
    'retired',
    'five',
  ])
  assert.deepEqual(
    importRecipe(merged.shelves, recipe, otherId).shelves,
    merged.shelves,
  )
  const other = { ...recipeFor(smart), name: shelf.name }
  const conflict = importRecipe([shelf], other, otherId)
  assert.equal(conflict.shelves[1].name, 'Tea break (2)')
  assert.deepEqual(
    importRecipe(conflict.shelves, other, id).shelves,
    conflict.shelves,
  )
  for (const raw of [
    '{}',
    'x'.repeat(64001),
    JSON.stringify({ ...recipe, version: 2 }),
    JSON.stringify({ ...recipe, slugs: ['../../bad'] }),
    JSON.stringify({ ...other, rules: {} }),
  ])
    assert.throws(() => parseRecipe(raw))
})

test('time-budget optimizer maximizes filled time under a hard round cap, breaks ties by count and excludes untimed games', () => {
  assert.deepEqual(
    fitBudget(games, 9, 2).map((g) => g.slug),
    ['four', 'five'],
  )
  assert.deepEqual(
    fitBudget(games, 9, 1).map((g) => g.slug),
    ['long'],
  )
  assert.deepEqual(
    fitBudget(games, 6, 2).map((g) => g.slug),
    ['four', 'two'],
  )
  assert.deepEqual(fitBudget(games, 1, 2), [])
  assert.deepEqual(
    fitBudget(
      games.filter((g) =>
        matches(g, { touch: true, unplayed: true }, new Set(['four', 'five'])),
      ),
      9,
      4,
    ).map((g) => g.slug),
    ['long', 'two'],
  )
})

test('shuffle is a permutation with a different opening game when alternatives exist', () => {
  const queue = shuffled(games, games[0].slug, () => 0.9999)
  assert.notEqual(queue[0].slug, games[0].slug)
  assert.deepEqual(new Set(queue), new Set(games))
  assert.equal(games[0].slug, 'long')
  assert.deepEqual(shuffled([games[0]], 'long'), [games[0]])
})

const at = new Date('2026-11-30T12:00:00Z').toISOString()
const later = new Date('2026-11-30T13:00:00Z').toISOString()
function activity(
  slug: string,
  run: string,
  kind: 'start' | 'result',
  time: string,
): Activity {
  return {
    version: 1,
    id: run + kind,
    run,
    slug,
    kind,
    at: time,
    title: slug,
    category: 'Arcade',
    ...(kind === 'result' ? { result: { score: 9, label: '9 points' } } : {}),
  }
}
test('queue resume and credits require a real matching passport start after launch, with deduplication and paired scores', () => {
  let session = newSession(id, 'Break', games.slice(0, 3), otherId, at)
  assert.equal(
    sessionReport(session, [activity('long', 'x', 'start', at)]).played,
    0,
  )
  session = changeQueue(session, 'long', 'launch', at)
  const good = activity('long', 'a', 'start', at)
  const rows = [
    good,
    good,
    activity('long', 'a', 'result', at),
    activity('four', 'b', 'start', later),
    activity('long', 'old', 'start', '2025-12-01T00:00:00Z'),
    activity('long', 'orphan', 'result', at),
  ]
  const report = sessionReport(session, rows)
  assert.equal(report.next?.slug, 'four')
  assert.equal(report.rounds, 1)
  assert.equal(report.finishes, 1)
  assert.equal(report.rows[0].scores[0].label, '9 points')
  assert.equal(
    sessionReport({ ...session, endedAt: at }, [
      ...rows,
      activity('long', 'later', 'start', later),
    ]).rounds,
    1,
  )
})
test('defer and skip keep a recoverable recap, and a follow-up includes only unplayed games', () => {
  const built = newSession(id, 'Break', games.slice(0, 3), otherId, at)
  const moved = changeQueue(built, 'long', 'defer', at)
  assert.deepEqual(
    moved.steps.map((step) => step.slug),
    ['four', 'five', 'long'],
  )
  const skipped = changeQueue(moved, 'four', 'skip', at)
  assert.equal(sessionReport(skipped, []).next?.slug, 'five')
  const finished = {
    ...changeQueue(skipped, 'five', 'launch', at),
    endedAt: later,
  }
  const report = sessionReport(finished, [activity('five', 'a', 'start', at)])
  assert.equal(report.skipped, 1)
  assert.equal(report.played, 1)
  assert.deepEqual(
    report.rows.filter((step) => !step.plays).map((step) => step.slug),
    ['four', 'long'],
  )
  assert.deepEqual(
    finished.steps.map((step) => step.slug),
    ['four', 'five', 'long'],
  )
  assert.equal(changeQueue(finished, 'long', 'skip', at), finished)
})
