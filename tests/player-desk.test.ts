import test from 'node:test'
import assert from 'node:assert/strict'
import type { Activity } from '../lib/passport'
import {
  DAY_MS,
  calendarMonth,
  compareRounds,
  dailyDebrief,
  defaultFilter,
  filterJournal,
  journalCsv,
  journalRounds,
  periodComparison,
  scoreTimeline,
  sittings,
} from '../lib/play-journal'
import { makeArchive, previewArchive } from '../lib/journal-archive'
import {
  cabinetCoverage,
  compareSlugs,
  discoveryDraw,
  eligibleGames,
  nextDuel,
  playHistory,
  readVotes,
  recommendations,
  rediscover,
  sharedTraits,
  type DiscoveryGame,
} from '../lib/discovery-desk'

const now = Date.parse('2026-12-01T12:00:00Z')
function start(
  run: string,
  slug: string,
  at: number,
  daily?: Activity['daily'],
): Activity {
  return {
    version: 1,
    id: run + ':start',
    run,
    slug,
    title: slug,
    category: 'Puzzle',
    kind: 'start',
    at: new Date(at).toISOString(),
    daily,
  }
}
function result(s: Activity, score: number, elapsed = 60000): Activity {
  return {
    ...s,
    kind: 'result',
    id: s.run + ':result',
    at: new Date(Date.parse(s.at) + elapsed).toISOString(),
    result: { score, label: score + ' points' },
  }
}
const first = start('first', 'coffee-connections', now - 8 * DAY_MS, {
  date: '2026-11-23',
  practice: false,
})
const second = start('second', 'coffee-connections', now - DAY_MS, {
  date: '2026-11-23',
  practice: true,
})
const third = start('third', 'snake', now - DAY_MS + 10 * 60000)
const events = [
  third,
  result(second, 5),
  first,
  result(first, 8),
  second,
  first,
]
const rounds = journalRounds(events)

test('journal joins immutable runs and filters by search, note, date, duration, outcome and daily mode', () => {
  const unrelated = result(start('third', 'other-game', now), 999)
  assert.equal(journalRounds([...events, unrelated]).at(-1)?.result, undefined)
  assert.deepEqual(
    rounds.map((r) => r.run),
    ['first', 'second', 'third'],
  )
  const notes = new Map([['second', 'rotate the corner']])
  assert.deepEqual(
    filterJournal(
      rounds,
      {
        days: 7,
        mode: 'practice',
        query: 'CORNER',
        outcome: 'finished',
        date: '2026-11-30',
      },
      now,
      notes,
    ).map((r) => r.run),
    ['second'],
  )
  assert.equal(
    filterJournal(
      rounds,
      { ...defaultFilter, outcome: 'unfinished' },
      now,
      notes,
    )[0].run,
    'third',
  )
})
test('calendar drilldown and adjustable idle-gap sittings preserve UTC boundaries', () => {
  assert.deepEqual(calendarMonth(rounds, '2026-11').at(-1), {
    date: '2026-11-30',
    plays: 2,
    finished: 1,
  })
  assert.equal(calendarMonth([], '2024-02').length, 29)
  assert.deepEqual(
    sittings(rounds, 10).map((s) => s.rounds.length),
    [2, 1],
  )
  assert.deepEqual(
    sittings(rounds, 5).map((s) => s.rounds.length),
    [1, 1, 1],
  )
})
test('equal-length periods show finish rates, breadth and active days without overlapping dates', () => {
  const { current, previous } = periodComparison(rounds, '2026-12-01', 7)
  assert.deepEqual(
    [
      current.first,
      current.rounds,
      current.finished,
      current.games,
      current.days,
      current.completion,
    ],
    ['2026-11-25', 2, 1, 2, 1, 50],
  )
  assert.deepEqual(
    [previous.last, previous.rounds, previous.completion],
    ['2026-11-24', 1, 100],
  )
})
test('record timeline, same-game head-to-head and dated practice respect scoring direction and tiebreakers', () => {
  const line = scoreTimeline(rounds, 'coffee-connections')
  assert.deepEqual(
    line.map((r) => r.best.score),
    [8, 5],
  )
  assert.deepEqual(compareRounds(line[0].round, line[1].round), {
    winner: 'second',
    difference: 3,
    elapsedDelta: 0,
  })
  assert.equal(compareRounds(line[0].round, rounds[2]), undefined)
  assert.equal(compareRounds(line[0].round, line[0].round), undefined)
  assert.equal(
    compareRounds(line[0].round, {
      ...line[1].round,
      result: { ...line[0].result, secondary: 2 },
    })?.winner,
    'second',
  )
  const [seed] = dailyDebrief(rounds)
  assert.deepEqual(
    [seed.date, seed.tries, seed.ranked?.score, seed.practice?.score],
    ['2026-11-23', 2, 8, 5],
  )
})
test('overlapping rounds establish records in finish order', () => {
  const early = start('long', 'coffee-connections', now)
  const late = start('short', 'coffee-connections', now + 500)
  const rounds = journalRounds([
    early,
    late,
    result(early, 8, 5000),
    result(late, 15, 1000),
  ])
  assert.deepEqual(
    scoreTimeline(rounds, early.slug).map((row) => [
      row.round.run,
      row.best.score,
      row.record,
    ]),
    [
      ['short', 15, true],
      ['long', 8, true],
    ],
  )
})
test('filtered CSV retains user notes and literal text safely across quotes, commas and formula prefixes', () => {
  const csv = journalCsv([rounds[0]], new Map([['first', '=SUM("hello,1")']]))
  assert.ok(csv.includes('\r\n'))
  assert.ok(csv.includes(`"'=SUM(""hello,1"")"`))
  assert.equal(csv.split('\r\n').length, 2)
})
test('journal archive validates files, previews duplicates, preserves local conflicts and retries partial imports', () => {
  const backup = JSON.stringify(
    makeArchive(
      [...events, result(start('orphan', 'snake', now), 4)],
      [
        { run: 'first', text: 'original' },
        { run: 'missing', text: 'orphan' },
      ],
    ),
  )
  const recovered = previewArchive(
    backup,
    [first],
    [{ run: 'first', text: 'local edit' }],
  )
  assert.equal(recovered.activities.length, 4)
  assert.equal(recovered.notes.length, 0)
  assert.equal(recovered.skipped, 5)
  assert.equal(
    previewArchive(backup, [first, ...recovered.activities], []).activities
      .length,
    0,
  )
  const collision = start(first.run, 'snake', now)
  const conflict = makeArchive(
    [collision, result(collision, 5)],
    [{ run: first.run, text: 'another game' }],
  )
  assert.deepEqual(previewArchive(JSON.stringify(conflict), [first], []), {
    activities: [],
    notes: [],
    skipped: 3,
  })
  const damaged = {
    ...makeArchive([first], []),
    activities: [
      null,
      { ...second, daily: { date: '2026-02-31', practice: true } },
      first,
    ],
    notes: [{}, { run: first.run, text: 'keep' }],
  }
  assert.deepEqual(previewArchive(JSON.stringify(damaged), [], []), {
    activities: [first],
    notes: [{ run: first.run, text: 'keep' }],
    skipped: 3,
  })
  assert.throws(() => previewArchive('bad', [], []), /journal JSON/)
  assert.throws(() =>
    previewArchive(JSON.stringify({ format: 'other' }), [], []),
  )
})

function game(
  slug: string,
  category: string,
  touch = true,
  minutes = 3,
): DiscoveryGame {
  return {
    id: slug,
    slug,
    title: slug,
    category,
    touch,
    sessionMinutes: minutes,
    tags: [category.toLowerCase()],
    averageRating: 0,
    totalRatings: 0,
    description: slug,
    thumbnailUrl: '/games/placeholder.svg',
    mood: category === 'Puzzle' ? 'Focused' : 'Energetic',
  }
}
const catalog = [
  game('coffee-connections', 'Puzzle'),
  game('2048', 'Puzzle'),
  game('snake', 'Arcade'),
  game('drift', 'Racing', false, 5),
]
test('recommendations learn from favorites, matched passport games and signed pairwise preference votes', () => {
  const history = playHistory(events)
  assert.equal(history.get('coffee-connections')?.count, 2)
  const votes = readVotes(
    new Map([
      ['1', '{"winner":"2048","loser":"drift"}'],
      ['2', 'invalid'],
      ['3', '{"winner":"missing","loser":"snake"}'],
    ]),
    catalog,
  )
  assert.deepEqual(votes, [{ winner: '2048', loser: 'drift' }])
  const picks = recommendations(
    catalog,
    catalog,
    history,
    new Set(['coffee-connections']),
    votes,
  )
  assert.ok(picks.slice(0, 2).every((item) => item.game.category === 'Puzzle'))
  assert.match(
    picks.find((item) => item.game.slug === '2048')!.reason,
    /coffee-connections/,
  )
  const pair = nextDuel(catalog, [])!
  const other = nextDuel(catalog, [
    { winner: pair[0].slug, loser: pair[1].slug },
  ])!
  assert.ok(!other.some((g) => pair.includes(g)))
  assert.equal(
    nextDuel(
      [pair[0], pair[1]],
      [{ winner: pair[0].slug, loser: pair[1].slug }],
    ),
    undefined,
  )
})
test('snoozes expire, session and device constraints apply before discovery, draws never repeat before exhaustion', () => {
  const hidden = new Map([
    ['snake', String(now + 1)],
    ['2048', String(now)],
  ])
  const pool = eligibleGames(catalog, true, 3, hidden, now)
  assert.deepEqual(
    pool.map((g) => g.slug),
    ['coffee-connections', '2048'],
  )
  const first = discoveryDraw(pool, '2026-12-01', new Set())!
  assert.equal(
    discoveryDraw([...pool].reverse(), '2026-12-01', new Set())!.slug,
    first.slug,
  )
  assert.notEqual(
    discoveryDraw(pool, '2026-12-01', new Set([first.slug]))!.slug,
    first.slug,
  )
  assert.equal(
    discoveryDraw(pool, '2026-12-01', new Set(pool.map((g) => g.slug))),
    undefined,
  )
})
test('comparison links deduplicate and validate selections; similar cabinets explain traits', () => {
  assert.deepEqual(
    compareSlugs(
      '2048,2048,unknown,drift,snake,coffee-connections',
      catalog,
    ).map((g) => g.slug),
    ['2048', 'drift', 'snake'],
  )
  assert.ok(
    sharedTraits(catalog[0], catalog[1]).score >
      sharedTraits(catalog[0], catalog[3]).score,
  )
  assert.ok(sharedTraits(catalog[0], catalog[1]).reasons.includes('Puzzle'))
})
test('unplayed coverage and rediscovery use actual starts and elapsed time', () => {
  const history = playHistory(events)
  assert.deepEqual(
    cabinetCoverage(catalog, history)
      .find(([c]) => c === 'Puzzle')![1]
      .unplayed.map((g) => g.slug),
    ['2048'],
  )
  assert.deepEqual(rediscover(catalog, history, now, 7), [])
  assert.deepEqual(
    rediscover(catalog, history, now, 1).map((x) => x.game.slug),
    ['coffee-connections'],
  )
})
