import assert from 'node:assert/strict'
import test from 'node:test'
import {
  challengeChoices,
  createRun,
  describeStage,
  importPlan,
  judgeRun,
  plan,
  sharePlan,
  stage,
  validatePlan,
  type ChallengeGame,
  type Run,
} from '../lib/challenges'
import {
  archiveRoute,
  budgetRoute,
  houseRoutes,
  trainingRoute,
} from '../lib/challenges-routes'
import { parseStudioSnapshot } from '../components/challenges-store'
import type { Activity } from '../lib/passport'

const games: ChallengeGame[] = [
  {
    slug: 'coffee-connections',
    title: 'Coffee Connections',
    category: 'Puzzle',
    touch: true,
    sessionMinutes: 2,
  },
  {
    slug: 'cup-stack',
    title: 'Cup Stack',
    category: 'Arcade',
    touch: true,
    sessionMinutes: 1,
  },
  {
    slug: 'sugar-orbit',
    title: 'Sugar Orbit',
    category: 'Action',
    touch: true,
    sessionMinutes: 3,
  },
  {
    slug: 'drift-king-2d',
    title: 'Drift King',
    category: 'Racing',
    touch: false,
    sessionMinutes: 4,
  },
]
const coffee = games[0].slug,
  cup = games[1].slug,
  sugar = games[2].slug
const base = Date.parse('2026-10-01T12:00:00Z'),
  day = 86400000
function events(
  slug: string,
  t: number,
  score?: number,
  run = slug + t,
  practice?: boolean,
): Activity[] {
  const date = new Date(base + t)
  const common = {
    version: 1 as const,
    run,
    slug,
    title: slug,
    category: games.find((g) => g.slug === slug)!.category,
    ...(practice !== undefined
      ? { daily: { date: date.toISOString().slice(0, 10), practice } }
      : {}),
  }
  const result: Activity[] = [
    { ...common, id: run + ':start', kind: 'start', at: date.toISOString() },
  ]
  if (score !== undefined)
    result.push({
      ...common,
      id: run + ':result',
      kind: 'result',
      at: new Date(base + t + 1).toISOString(),
      result: { score, label: 'Result ' + score },
    })
  return result
}
function make(
  stages: Parameters<typeof plan>[1],
  minutes: number | null = null,
  attempts: number | null = null,
  past: Activity[] = [],
) {
  return createRun(
    plan('Test route', stages, minutes, attempts),
    games,
    past,
    0,
    undefined,
    base,
  )
}
function verdict(run: Run, entries: Activity[], elapsed = 60000) {
  return judgeRun(run, entries, base + elapsed)
}

test('relay advances from fresh, ordered sessions and consumes each round once', () => {
  const before = events(cup, 0),
    r = make([stage('play', [cup]), stage('finish', [cup])], null, null, before)
  const first = events(cup, 100, 3),
    next = events(cup, 200, 4)
  assert.equal(verdict(r, [...before, ...first, ...first]).index, 1)
  assert.deepEqual(verdict(r, [...next, ...first, ...next]).splits, [100, 201])
  assert.equal(verdict(r, [...before, { ...first[1], run: 'orphan' }]).index, 0)
})

test('score trials respect lower/higher direction; mismatched and orphan results cannot qualify', () => {
  const lower = make([stage('score', [coffee], 1, 10)]),
    higher = make([stage('score', [cup], 1, 4)])
  assert.equal(verdict(lower, events(coffee, 1, 11)).index, 0)
  assert.equal(verdict(lower, events(coffee, 1, 10)).status, 'completed')
  assert.equal(verdict(higher, events(cup, 1, 3)).index, 0)
  assert.equal(verdict(higher, events(cup, 1, 4)).status, 'completed')
  assert.equal(
    verdict(lower, [
      events(cup, 1)[0],
      { ...events(coffee, 1, 2)[1], run: cup + '1' },
    ]).index,
    0,
  )
  assert.match(describeStage(lower.plan.stages[0], games), /10 or less/)
})

test('genre expedition needs distinct categories; daily streak resets on a gap and deduplicates shared days', () => {
  const genre = make([stage('categories', [coffee, cup], 2)])
  assert.deepEqual(
    verdict(genre, [...events(cup, 1), ...events(cup, 2)]).genres,
    ['Arcade'],
  )
  assert.equal(
    verdict(genre, [...events(cup, 1), ...events(coffee, 2)]).status,
    'completed',
  )
  const streak = make([stage('days', [coffee], 2)])
  assert.equal(
    verdict(streak, [...events(coffee, 1), ...events(coffee, 20)], day * 2)
      .value,
    0,
  )
  assert.equal(
    verdict(
      streak,
      [...events(coffee, 1), ...events(coffee, day * 2 + 10)],
      day * 2 + 20,
    ).value,
    1,
  )
  assert.equal(
    verdict(
      streak,
      [...events(coffee, 1), ...events(coffee, day + 10)],
      day + 20,
    ).status,
    'completed',
  )
})

test('sprints complete at the deadline and reject late results, including after reopening', () => {
  const r = make([stage('finish', [cup])], 1)
  assert.equal(verdict(r, events(cup, 59999, 4), 120000).status, 'completed')
  assert.equal(verdict(r, events(cup, 60000, 4), 120000).status, 'expired')
})

test('blueprint builder rules and portable exchange validate limits, catalog, Unicode and malicious payloads', () => {
  const design = plan(
    'Trà ☕',
    [stage('play', [cup]), stage('score', [coffee], 1, 8)],
    5,
    2,
  )
  const token = sharePlan(validatePlan(design, games))
  assert.deepEqual(
    importPlan('https://example.invalid/challenges#route=' + token, games),
    design,
  )
  for (const item of [
    plan('', []),
    plan('Bad', [stage('bank', [coffee], 1, 50)]),
    plan('Bad', [stage('days', [cup], 4)], 60),
    plan('Bad', [stage('categories', [cup], 2)]),
    plan('Bad', [stage('finish', ['drift-king-2d'])]),
    plan('Bad', [stage('play', ['missing'])]),
    plan('Bad', [stage('play', [cup, cup])]),
    plan('Bad', [stage('daily', ['drift-king-2d'])]),
    plan('Bad', [stage('finish', [cup], 3)], null, 2),
  ])
    assert.throws(() => validatePlan(item, games))
  assert.throws(() => importPlan('feedback!', games))
  assert.throws(() => importPlan(token, games.slice(1)))
})

test('checkpoint forks, replays and split ghosts start fresh without affecting the source run', () => {
  const r = make([stage('play', [coffee]), stage('play', [cup])])
  const first = [...events(coffee, 10), ...events(cup, 24)]
  const completed = verdict(r, first)
  const fork = createRun(r.plan, games, first, 1, undefined, base + 30)
  const race = createRun(r.plan, games, first, 0, completed.splits, base + 30)
  assert.notEqual(r.id, fork.id)
  assert.equal(verdict(fork, first).status, 'active')
  assert.equal(
    verdict(fork, [...first, ...events(cup, 40)]).status,
    'completed',
  )
  assert.deepEqual(
    verdict(race, [...first, ...events(coffee, 34), ...events(cup, 42)]).splits,
    [4, 12],
  )
  assert.deepEqual(race.ghost, [10, 24])
  assert.deepEqual(verdict(r, first), completed)
  assert.throws(() => createRun(r.plan, games, [], 3))
})

test('personal best trials freeze pre-run records and support tie-break improvements', () => {
  const past = events(coffee, -100, 8),
    r = make([stage('best', [coffee])], null, null, past)
  assert.equal(verdict(r, [...past, ...events(coffee, 1, 9)]).index, 0)
  assert.equal(
    verdict(r, [...past, ...events(coffee, 1, 7)]).status,
    'completed',
  )
  const tied = events(coffee, 2, 8)
  tied[1].result!.secondary = 1
  assert.equal(verdict(r, tied).status, 'completed')
  assert.equal(
    verdict(make([stage('best', [cup])]), events(cup, 1, 1)).status,
    'completed',
  )
})

test('score banks count independent finishes once; consecutive-hit drills reset after a miss', () => {
  const bank = make([stage('bank', [cup], 1, 10)]),
    two = events(cup, 1, 2),
    eight = events(cup, 3, 8)
  assert.equal(verdict(bank, [...two, ...two]).value, 2)
  assert.equal(verdict(bank, [...two, ...eight]).status, 'completed')
  const combo = make([stage('combo', [cup], 2, 5)]),
    first = events(cup, 1, 9),
    miss = events(cup, 3, 2),
    hit = events(cup, 5, 7)
  assert.equal(verdict(combo, [...first, ...miss, ...hit]).value, 1)
  assert.equal(
    verdict(combo, [...first, ...miss, ...hit, ...events(cup, 9, 6)]).status,
    'completed',
  )
})

test('daily goals require an eligible current daily, discovery goals exclude historically stamped games', () => {
  const daily = make([stage('daily', [cup])])
  assert.equal(
    verdict(daily, [
      ...events(cup, 1, 3),
      ...events(cup, 3, 7, 'practice', true),
    ]).index,
    0,
  )
  assert.equal(
    verdict(daily, events(cup, 5, 1, 'today', false)).status,
    'completed',
  )
  const past = events(coffee, -100),
    discover = make([stage('discover', [coffee, cup])], null, null, past)
  assert.equal(verdict(discover, events(coffee, 1)).index, 0)
  assert.equal(verdict(discover, events(cup, 4)).status, 'completed')
  assert.throws(() => make([stage('discover', [coffee])], null, null, past))
})

test('attempt contracts allow their final finish, fail a consumed budget and ignore unrelated games', () => {
  const r = make([stage('score', [cup], 1, 4)], null, 1)
  assert.equal(verdict(r, events(cup, 1)).status, 'active')
  assert.equal(
    verdict(r, [...events(coffee, 1), ...events(cup, 5, 4)]).status,
    'completed',
  )
  assert.equal(verdict(r, events(cup, 5, 3)).status, 'out of attempts')
  assert.equal(
    verdict(r, [...events(cup, 5), ...events(cup, 10, 5)]).status,
    'out of attempts',
  )
})

test('date archives are deterministic across catalog orders, differ day to day and reject invalid/future dates', () => {
  const dayA = archiveRoute('2026-10-02', games, '2026-10-04')
  assert.deepEqual(
    dayA,
    archiveRoute('2026-10-02', [...games].reverse(), '2026-10-04'),
  )
  assert.notDeepEqual(
    dayA.stages,
    archiveRoute('2026-10-03', games, '2026-10-04').stages,
  )
  assert.throws(() => archiveRoute('2026-02-30', games, '2026-11-01'))
  assert.throws(() => archiveRoute('2027-01-01', games, '2026-11-01'))
})

test('training chooses underplayed genres; break planner obeys estimated minutes, genre and touch', () => {
  const similar = { ...games[1], slug: 'third-arcade', title: 'Third Arcade' }
  const ranked = trainingRoute(
    [...games.slice(0, 3), similar],
    [...events(cup, 1), ...events(cup, 2)],
  )
  assert.ok(ranked.stages.some((s) => s.games.includes('third-arcade')))
  assert.ok(!ranked.stages.some((s) => s.games.includes(cup)))
  const budget = budgetRoute(games, 3, '', true)
  assert.deepEqual(
    budget.stages.map((s) => s.games[0]),
    [cup, coffee],
  )
  assert.deepEqual(
    budgetRoute(games, 6, 'Action', true).stages.map((s) => s.games[0]),
    [sugar],
  )
  assert.throws(() => budgetRoute(games, 6, 'Racing', true))
  assert.throws(() => budgetRoute(games, 0, '', false))
  assert.ok(houseRoutes(games).every((row) => validatePlan(row.design, games)))
})

test('history merges independent run records, ignores corrupt rows and freezes retired runs at their earliest retirement', () => {
  const a = make([stage('play', [cup])]),
    b = make([stage('play', [sugar])])
  const row = (key: string, v: unknown) =>
    JSON.stringify([key, JSON.stringify(v)])
  const data = JSON.stringify([
    row('run:' + a.id, a),
    row('run:' + b.id, b),
    row('run:corrupt', {}),
    row('stop:b', { id: a.id, at: base + 20 }),
    row('stop:a', { id: a.id, at: base + 10 }),
  ])
  const parsed = parseStudioSnapshot(data)
  assert.equal(parsed.runs.length, 2)
  assert.equal(parsed.stops.get(a.id), base + 10)
  assert.equal(
    judgeRun(a, events(cup, 12), base + 60, parsed.stops.get(a.id)).status,
    'retired',
  )
  assert.equal(
    judgeRun(a, events(cup, 8), base + 60, parsed.stops.get(a.id)).status,
    'completed',
  )
  assert.equal(parseStudioSnapshot('unavailable').available, false)
})

test('UTC streaks and dated archives span leap days and calendar years; abandoned last attempts can retire and restart', () => {
  const shift = Date.parse('2027-01-01T00:00:00Z') - base
  const design = plan('Midnight streak', [stage('days', [cup], 2)])
  const r = createRun(design, games, [], 0, undefined, base + shift - 60000)
  const entries = [...events(cup, shift - 1), ...events(cup, shift + 1)]
  assert.equal(judgeRun(r, entries, base + shift + 2).status, 'completed')
  assert.notDeepEqual(
    archiveRoute('2024-02-29', games, '2024-03-01').stages,
    archiveRoute('2024-03-01', games, '2024-03-01').stages,
  )
  assert.throws(() => archiveRoute('2025-02-29', games, '2026-01-01'))
  assert.notDeepEqual(
    archiveRoute('2026-12-31', games, '2027-01-01').stages,
    archiveRoute('2027-01-01', games, '2027-01-01').stages,
  )
  const stale = events(cup, 10, 5, 'yesterday', false)
  stale[0].daily!.date = '2026-09-30'
  assert.equal(verdict(make([stage('daily', [cup])]), stale).index, 0)
  const limited = make([stage('finish', [cup])], null, 1)
  const abandoned = events(cup, 10)
  assert.equal(verdict(limited, abandoned).status, 'active')
  assert.equal(
    judgeRun(limited, abandoned, base + 50, base + 40).status,
    'retired',
  )
  const retry = createRun(
    limited.plan,
    games,
    abandoned,
    0,
    undefined,
    base + 60,
  )
  assert.equal(
    verdict(retry, [...abandoned, ...events(cup, 65, 3)]).status,
    'completed',
  )
})

test('catalogs above 100 games retain late-ordered cabinets, genre diversity and portable house routes', () => {
  const fillers = Array.from({ length: 120 }, (_, i) => ({
    ...games[1],
    slug: 'cabinet-' + i,
    title: 'Cabinet ' + i,
  }))
  const catalog = [...fillers, ...games]
  const late = validatePlan(
    plan('Late cabinet', [stage('play', [sugar])]),
    catalog,
  )
  assert.deepEqual(importPlan(sharePlan(late), catalog), late)
  const routes = houseRoutes(catalog)
  assert.ok(routes.some((r) => r.design.title === 'Coffee precision'))
  assert.ok(routes.some((r) => r.design.title === 'Daily regular'))
  for (const route of routes)
    assert.doesNotThrow(() => validatePlan(route.design, catalog))
})

test('duplicate game titles have distinct selector, rules and launch labels while routes retain canonical slugs', () => {
  const choices = challengeChoices([
    { ...games[0], slug: 'snake', title: 'Neon Snake', category: 'Arcade' },
    {
      ...games[1],
      slug: 'neon-snake',
      title: 'Neon Snake',
      category: 'Action',
    },
    {
      ...games[2],
      slug: 'another-snake',
      title: 'Neon Snake',
      category: 'Action',
    },
    games[0],
  ])
  assert.equal(choices[0].title, 'Neon Snake · Arcade')
  assert.match(choices[1].title, /Action \(neon-snake\)/)
  assert.match(choices[2].title, /Action \(another-snake\)/)
  assert.equal(choices[3].title, 'Coffee Connections')
  assert.equal(
    describeStage(stage('score', ['neon-snake'], 1, 10), choices).includes(
      choices[1].title,
    ),
    true,
  )
})
