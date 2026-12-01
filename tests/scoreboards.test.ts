import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import {
  roomFilters,
  roomLink,
  roomQuery,
  type RoomParams,
} from '../lib/scoreboards'
import {
  dataset,
  readRecords,
  type Dataset,
  type ScoreRead,
} from '../lib/scoreboards-queries'

const now = new Date('2026-12-10T12:01:00Z')
let db: PGlite
const read: ScoreRead = async <T extends Record<string, unknown>>(
  sql: string,
  values: unknown[],
) => (await db.query<T>(sql, values)).rows
function records<K extends Dataset>(kind: K, params: RoomParams = {}) {
  const f = roomFilters(params, now)
  assert.equal(dataset(f), kind)
  return readRecords(read, kind, f, now)
}
const cabinet = {
  view: 'cabinet',
  game: 'test-track',
  window: 'week',
  week: '2026-12-07',
}
before(async () => {
  db = await PGlite.create()
  for (const name of (await readdir('database/migrations'))
    .filter((x) => x.endsWith('.sql'))
    .sort())
    await db.exec(await readFile('database/migrations/' + name, 'utf8'))
  const games = [
    ['test-track', 'Test Track', 'Arcade'],
    ['puzzle', 'Puzzle Table', 'Puzzle'],
    ['zero', 'Zero Hour', 'Arcade'],
    ['vacant', 'Open Cabinet', 'Racing'],
    ['coffee-connections', 'Coffee Connections', 'Puzzle'],
    ['neon-pong-pvp', 'Neon Pong', 'Arcade'],
  ]
  for (const [slug, title, category] of games)
    await db.query(
      `INSERT INTO games(slug,title,description,thumbnail_url,category,developer_name,package_name,version)
    VALUES($1,$2,'Test','/art.jpg',$3,'Test',$1,'1')`,
      [slug, title, category],
    )
  const rows: [string, string, number, string][] = [
    ['test-track', 'Ace', 100, '2026-12-03T13:00:00Z'],
    ['test-track', 'Blue', 130, '2026-12-06T23:59:59Z'],
    ['test-track', 'Ace', 70, '2026-12-07T00:00:00Z'],
    ['test-track', 'Blue', 90, '2026-12-07T00:15:00Z'],
    ['test-track', 'Ace', 100, '2026-12-07T01:00:00Z'],
    ['test-track', 'Blue', 90, '2026-12-08T01:00:00Z'],
    ['test-track', 'Cat', 100, '2026-12-09T01:00:00Z'],
    ['test-track', 'Ace', 50, '2026-12-10T01:00:00Z'],
    ['puzzle', 'Blue', 20, '2026-12-08T02:00:00Z'],
    ['puzzle', 'Ace', 10, '2026-12-08T02:00:01Z'],
    ['zero', 'Micro%', 0, '2026-12-08T02:00:00Z'],
    ['zero', 'micro%', 0, '2026-12-08T02:00:00Z'],
    ['coffee-connections', 'Ignored rotations', 500, '2026-12-08T02:00:00Z'],
    ['neon-pong-pvp', 'Ignored match', 300, '2026-12-08T02:00:00Z'],
  ]
  for (const [slug, name, score, at] of rows)
    await db.query(
      `INSERT INTO leaderboards(game_id,user_id,username,score,created_at,metadata)
    SELECT id,'private-session',$2,$3,$4,'{"private":"secret"}' FROM games WHERE slug=$1`,
      [slug, name, score, at],
    )
})
after(async () => {
  await db.close()
})
test('canonical deep links retain relevant bounded filters, archives and exact names', () => {
  const input = roomFilters(
    {
      view: 'rivals',
      name: 'A&B',
      rival: ' Blue ',
      q: 'discard',
      week: '2026-12-03',
      window: 'week',
      page: '99999',
    },
    now,
  )
  assert.equal(input.week, '2026-11-30')
  assert.equal(input.page, 500)
  assert.equal(
    roomLink(input),
    '/scoreboards?view=rivals&window=week&week=2026-11-30&name=A%26B&rival=Blue',
  )
  assert.equal(roomQuery(input, { page: 2 }).get('page'), '2')
  assert.equal(
    roomFilters(
      {
        view: ['cabinet'],
        page: '3.5',
        week: '2026-02-30',
        score: '9007199254740992',
      },
      now,
    ).score,
    '',
  )
  assert.equal(
    roomFilters({ week: '2027-02-01', name: 'x'.repeat(31) }, now).week,
    '2026-12-07',
  )
})
test('cabinet directory includes open records and applies category; weekly bounds exclude Sunday', async () => {
  const hall = await records('hall', { category: 'Racing' })
  assert.deepEqual(
    hall.rows.map((r) => [r.slug, r.names, r.best]),
    [['vacant', 0, null]],
  )
  const current = await records('hall', {
    window: 'week',
    week: cabinet.week,
    category: 'Arcade',
  })
  assert.deepEqual(
    current.rows.map((r) => [r.slug, r.best, r.leaders]),
    [
      ['test-track', 100, 2],
      ['zero', 0, 2],
    ],
  )
  const all = await records('hall')
  assert.equal(all.rows.find((r) => r.slug === 'test-track')?.best, 130)
  const prior = await records('ladder', { ...cabinet, week: '2026-11-30' })
  assert.deepEqual(
    prior.rows.map((r) => r.best),
    [130, 100],
  )
  assert(!JSON.stringify(all).includes('private-session'))
  assert(!JSON.stringify(all).includes('secret'))
})
test('one best per exact name, competition ties, next target and previous-week rank movement', async () => {
  const r = await records('ladder', cabinet)
  assert.deepEqual(
    r.rows.map((x) => [
      x.name,
      x.best,
      x.place,
      x.previous,
      x.higher,
      x.attempts,
      x.ties,
    ]),
    [
      ['Ace', 100, 1, 2, null, 3, 2],
      ['Cat', 100, 1, null, null, 1, 2],
      ['Blue', 90, 3, 1, 100, 2, 1],
    ],
  )
  assert.equal(r.total, 3)
})
test('score distribution uses name bests and projected placement reports ties and next higher score', async () => {
  const { summary: s } = await records('ladder', { ...cabinet, score: '90' })
  assert(s)
  assert.deepEqual(
    [s.field, s.attempts, s.low, s.quartile, s.median, s.upper, s.high],
    [3, 6, 90, 90, 100, 100, 100],
  )
  assert.deepEqual(
    [s.higher + 1, s.lower, s.equal, s.next_score],
    [3, 0, 1, 100],
  )
  const zero = (
    await records('ladder', { ...cabinet, game: 'zero', score: '0' })
  ).summary
  assert.equal(zero?.equal, 2)
  assert.equal(
    (await records('ladder', { ...cabinet, game: 'unknown' })).summary,
    null,
  )
})
test('record progression excludes equal scores and regressions; attempts preserve every public result', async () => {
  const history = await records('records', { ...cabinet, section: 'history' })
  assert.deepEqual(
    history.rows.map((r) => [r.score, r.old]),
    [
      [100, 90],
      [90, 70],
      [70, null],
    ],
  )
  const feed = await records('attempts', { ...cabinet, section: 'attempts' })
  assert.deepEqual(
    feed.rows.map((r) => r.score),
    [50, 100, 90, 100, 90, 70],
  )
  assert.equal('event' in feed.rows[0], false)
})
test('literal name search preserves case-distinct profiles; public scorecards and improvements are per cabinet', async () => {
  const names = await records('names', { view: 'names', q: '%' })
  assert.deepEqual(names.rows.map((r) => r.name).sort(), ['Micro%', 'micro%'])
  assert.equal(
    (await records('names', { view: 'names', q: "' OR true --" })).total,
    0,
  )
  const profile = { ...cabinet, view: 'profile', name: 'Ace' }
  assert.deepEqual(
    (await records('profile', profile)).rows.map((r) => [r.slug, r.place]),
    [
      ['test-track', 1],
      ['puzzle', 2],
    ],
  )
  const improvements = await records('improvements', {
    ...profile,
    section: 'history',
  })
  assert.deepEqual(
    improvements.rows.map((r) => [r.slug, r.score, r.old]),
    [
      ['puzzle', 10, null],
      ['test-track', 100, 70],
      ['test-track', 70, null],
    ],
  )
})
test('rivals compare only shared cabinets; medal standings honor tied rank and normalize close races', async () => {
  const filters = { window: 'week', week: cabinet.week }
  const paired = await records('rivals', {
    ...filters,
    view: 'rivals',
    name: 'Ace',
    rival: 'Blue',
  })
  assert.deepEqual(paired.matchup, { wins: 1, draws: 0, losses: 1 })
  assert.equal(paired.total, 2)
  assert.equal(
    (
      await records('rivals', {
        ...filters,
        view: 'rivals',
        name: 'Ace',
        rival: 'Ace',
      })
    ).total,
    0,
  )
  const medals = (await records('medals', { ...filters, view: 'medals' })).rows
  assert.deepEqual(
    medals.map((r) => [r.name, r.place, r.gold, r.silver, r.bronze]),
    [
      ['Ace', 1, 1, 1, 0],
      ['Blue', 2, 1, 0, 1],
      ['Cat', 3, 1, 0, 0],
      ['Micro%', 3, 1, 0, 0],
      ['micro%', 3, 1, 0, 0],
    ],
  )
  const races = await records('races', { ...filters, view: 'races' })
  assert.deepEqual(
    races.rows.map((r) => [r.slug, r.relative]),
    [
      ['test-track', 0],
      ['zero', 0],
      ['puzzle', 0.5],
    ],
  )
})
test('record pages stay bounded, count the entire result and preserve deterministic ordering', async () => {
  await db.exec(`INSERT INTO leaderboards(game_id,user_id,username,score,created_at)
    SELECT id,'test','Page '||i,7,'2025-02-02T00:00:00Z' FROM games CROSS JOIN generate_series(1,25) AS i WHERE slug='vacant'`)
  const first = await records('names', { view: 'names', q: 'Page ' })
  const second = await records('names', {
    view: 'names',
    q: 'Page ',
    page: '2',
  })
  assert.deepEqual(
    [first.rows.length, second.rows.length, second.total],
    [20, 5, 25],
  )
  assert.equal(
    new Set([...first.rows, ...second.rows].map((r) => r.name)).size,
    25,
  )
})

test('unsupported cabinets contribute no names, medals, record listings or standalone ladder', async () => {
  assert(
    !(await records('hall')).rows.some(
      (row) =>
        row.slug === 'coffee-connections' || row.slug === 'neon-pong-pvp',
    ),
  )
  assert.equal(
    (await records('names', { view: 'names', q: 'Ignored' })).total,
    0,
  )
  assert(
    !(await records('medals', { view: 'medals' })).rows.some((row) =>
      row.name.startsWith('Ignored'),
    ),
  )
  assert.equal(
    (await records('ladder', { ...cabinet, game: 'coffee-connections' }))
      .summary,
    null,
  )
  const trial = (await records('ladder', { ...cabinet, score: '0' })).summary
  assert(trial)
  assert.deepEqual(
    [trial.higher + 1, trial.next_score, trial.equal],
    [4, 90, 0],
  )
})
