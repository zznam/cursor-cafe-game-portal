import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  entrants,
  newTournament,
  parseTournament,
  recordResult,
  standingsCsv,
  tournamentBoard,
  undoResult,
  type Rules,
  type Tournament,
} from '../lib/tournaments'

const id = '4de9bfb5-7c75-4a02-aab3-c3b29b470166'
const rules: Rules = {
  title: 'Café Cup',
  game: 'breakout',
  names: ['Alex', 'Blair', 'Casey', 'Drew'],
  format: 'knockout',
  scoreOrder: 'high',
  doubles: false,
  playoff: false,
  bronze: true,
  rounds: 2,
  stations: 2,
  minutes: 10,
  start: Date.UTC(2026, 4, 1, 12),
}
function event(extra: Partial<Rules> = {}) {
  return newTournament({ ...rules, ...extra }, id)
}
function win(e: Tournament, match: string, first = true) {
  return recordResult(e, match, {
    type: 'score',
    a: first ? 3 : 1,
    b: first ? 1 : 3,
  })
}
function finish(e: Tournament, kind?: string) {
  for (let i = 0; i < 150; i++) {
    const next = tournamentBoard(e).matches.find(
      (m) => m.a && m.b && !m.score && (!kind || m.kind === kind),
    )
    if (!next) return e
    e = win(e, next.id)
  }
  throw new Error('Did not finish the schedule.')
}

test('seeded knockout spreads top seeds, advances byes and crowns the final winner', () => {
  const start = event({ names: ['A', 'B', 'C', 'D', 'E'] })
  const first = tournamentBoard(start).matches.filter((m) => m.round === 1)
  assert.deepEqual(
    first.map((m) => [m.a, m.b]),
    [
      [1, 0],
      [4, 5],
      [2, 0],
      [3, 0],
    ],
  )
  assert.throws(() => win(start, first[0].id), /Both opponents/)
  const board = tournamentBoard(finish(start))
  assert.equal(board.champion, 1)
  assert.equal(board.complete, true)
  assert.equal(board.standings[0].seed, 1)
})

test('bronze draws from semifinal losers and result correction clears only changed dependencies', () => {
  let e = event()
  e = win(e, 'ko-1-1')
  e = win(e, 'ko-1-2')
  e = win(e, 'ko-2-1')
  e = win(e, 'bronze-2-2', false)
  assert.equal(tournamentBoard(e).standings[2].name, 'Casey')
  const reversed = win(e, 'ko-1-1', false)
  assert.deepEqual(Object.keys(reversed.results).sort(), ['ko-1-1', 'ko-1-2'])
  assert.equal(tournamentBoard(reversed).champion, undefined)
  const restored = undoResult(reversed)
  assert.deepEqual(restored.results, e.results)
  assert.throws(() => undoResult(restored), /no score change/)
  const sameWinner = recordResult(e, 'ko-1-1', { type: 'score', a: 4, b: 1 })
  assert.deepEqual(sameWinner.results['ko-2-1'], e.results['ko-2-1'])
  const cleared = recordResult(e, 'ko-1-1', null)
  assert.deepEqual(Object.keys(cleared.results), ['ko-1-2'])
})

test('a round robin includes each pairing exactly once; odd fields rest once apiece', () => {
  for (let n = 2; n <= 16; n++) {
    const e = event({
      format: 'league',
      names: Array.from({ length: n }, (_, i) => 'Player ' + i),
    })
    const board = tournamentBoard(e)
    const pairKeys = board.matches
      .filter((m) => !m.bye)
      .map((m) => [m.a, m.b].sort((a, b) => a! - b!).join(':'))
    assert.equal(pairKeys.length, (n * (n - 1)) / 2)
    assert.equal(new Set(pairKeys).size, pairKeys.length)
    const byes = board.matches.flatMap((m) => (m.bye ? [m.bye] : []))
    assert.equal(byes.length, n % 2 ? n : 0)
    assert.equal(new Set(byes).size, byes.length)
  }
})

test('station allocation is collision-free and preserves round barriers and entrant availability', () => {
  const e = event({
    names: Array.from({ length: 8 }, (_, i) => String(i)),
    format: 'league',
    stations: 3,
    minutes: 7,
  })
  const fixtures = tournamentBoard(e).matches
  assert.equal(fixtures[0].at, rules.start)
  assert.equal(fixtures[3].at, rules.start + 7 * 60_000)
  assert.equal(fixtures[4].at, rules.start + 14 * 60_000)
  assert.equal(
    new Set(fixtures.map((m) => [m.at, m.station].join('/'))).size,
    fixtures.length,
  )
  for (let seed = 1; seed <= 8; seed++) {
    const itinerary = fixtures.filter((m) => m.a === seed || m.b === seed)
    assert.equal(itinerary.length, 7)
    assert.equal(new Set(itinerary.map((m) => m.at)).size, 7)
  }
})

test('Swiss generates score-based rounds on completion, avoids rematches and rotates the bye', () => {
  let e = event({
    format: 'swiss',
    names: ['A', 'B', 'C', 'D', 'E'],
    rounds: 3,
  })
  const first = tournamentBoard(e).matches
  assert.equal(Math.max(...first.map((m) => m.round)), 1)
  e = win(e, first.find((m) => !m.bye)!.id)
  assert.equal(Math.max(...tournamentBoard(e).matches.map((m) => m.round)), 1)
  e = finish(e)
  const board = tournamentBoard(e)
  const played = board.matches.filter((m) => !m.bye)
  assert.equal(
    new Set(played.map((m) => [m.a, m.b].sort().join(':'))).size,
    played.length,
  )
  assert.equal(
    new Set(board.matches.filter((m) => m.bye).map((m) => m.bye)).size,
    3,
  )
  assert.equal(
    board.standings.reduce((n, p) => n + p.points, 0),
    (played.length + 3) * 3,
  )
  const cleared = recordResult(e, first.find((m) => !m.bye)!.id, null)
  assert.equal(
    Math.max(...tournamentBoard(cleared).matches.map((m) => m.round)),
    1,
  )
  assert.equal(Object.values(cleared.results).length, 1)
})

test('head-to-head points, draws, score difference, seed order and playoff qualification', () => {
  let e = event({ format: 'league', playoff: true, names: ['A', 'B', 'C'] })
  assert.throws(() => win(e, 'playoff-4-1'), /Both opponents/)
  for (const m of tournamentBoard(e).matches.filter(
    (m) => m.kind === 'league' && !m.bye,
  )) {
    e = recordResult(e, m.id, { type: 'score', a: 1, b: 1 })
  }
  let board = tournamentBoard(e)
  assert.deepEqual(
    board.standings.map((p) => [p.seed, p.points, p.draws]),
    [
      [1, 2, 2],
      [2, 2, 2],
      [3, 2, 2],
    ],
  )
  assert.equal(board.champion, undefined)
  assert.throws(
    () => recordResult(e, 'playoff-4-1', { type: 'score', a: 1, b: 1 }),
    /tiebreak/,
  )
  e = win(e, 'playoff-4-1', false)
  board = tournamentBoard(e)
  assert.equal(board.champion, 2)
  assert.equal(board.standings[0].name, 'B')
  const replacement = recordResult(e, 'rr-1-2', { type: 'score', a: 0, b: 5 })
  assert.equal(tournamentBoard(replacement).standings[0].name, 'C')
  assert.equal(tournamentBoard(replacement).champion, undefined)
})

test('balanced doubles, forfeits without artificial score margins, and results stay between entrants', () => {
  let e = event({
    format: 'league',
    doubles: true,
    names: ['A', 'B', 'C', 'D', 'E', 'F'],
  })
  assert.deepEqual(
    entrants(e.rules).map((p) => p.name),
    ['A + F', 'B + E', 'C + D'],
  )
  const m = tournamentBoard(e).matches.find((m) => !m.bye)!
  e = recordResult(e, m.id, { type: 'forfeit', side: 'a' })
  const row = tournamentBoard(e).standings.find((p) => p.seed === m.b)!
  assert.deepEqual(
    [row.points, row.wins, row.scored, row.conceded],
    [3, 1, 0, 0],
  )
  assert.equal(recordResult(e, m.id, { type: 'forfeit', side: 'a' }), e)
})

test('validated recovery and CSV export preserve results, quote names and reject stray match records', () => {
  const e = win(event({ names: ['=formula', 'A, B', 'C', 'D'] }), 'ko-1-1')
  assert.deepEqual(parseTournament(JSON.stringify(e)), e)
  const csv = standingsCsv(e)
  assert.ok(csv.includes('"\'=formula"'))
  assert.ok(csv.includes('"A, B"'))
  const bad = structuredClone(e)
  bad.results['ko-2-1'] = { a: 1, b: 2, score: { type: 'score', a: 1, b: 0 } }
  assert.throws(() => parseTournament(JSON.stringify(bad)), /unavailable match/)
  assert.throws(() => parseTournament('{"version":99}'), /valid version/)
  assert.throws(() => parseTournament('x'.repeat(100001)), /too large/)
  assert.throws(() => event({ names: ['A', 'a'] }), /different name/)
  assert.throws(
    () => event({ names: ['A', 'B', 'C'], doubles: true }),
    /even number/,
  )
  assert.throws(
    () => event({ format: 'swiss', rounds: 5 }),
    /Reduce the Swiss rounds/,
  )
  const rematch = newTournament(e.rules, 'c08e2dbe-b34d-4ea9-ac96-9809fe266e65')
  assert.notEqual(rematch.id, e.id)
  assert.deepEqual(rematch.results, {})
  assert.deepEqual(entrants(rematch.rules), entrants(e.rules))
})

test('time and stroke events award the lower result and retain deterministic ties', () => {
  const e = event({
    format: 'league',
    scoreOrder: 'low',
    names: ['A', 'B', 'C'],
  })
  const match = tournamentBoard(e).matches.find((m) => !m.bye)!
  const next = recordResult(e, match.id, { type: 'score', a: 16, b: 12 })
  const board = tournamentBoard(next)
  assert.equal(board.standings[0].seed, match.b)
  assert.equal(board.standings[0].points, 3)
})

test('league ties use score difference, then score for before original seed', () => {
  let e = event({ format: 'league', names: ['C', 'B', 'A'] })
  const scores: Record<string, number> = {
    AB: 10,
    BA: 1,
    BC: 6,
    CB: 0,
    CA: 3,
    AC: 0,
  }
  for (const match of tournamentBoard(e).matches.filter((m) => !m.bye)) {
    const a = e.rules.names[match.a! - 1],
      b = e.rules.names[match.b! - 1]
    e = recordResult(e, match.id, {
      type: 'score',
      a: scores[a + b],
      b: scores[b + a],
    })
  }
  assert.deepEqual(
    tournamentBoard(e).standings.map((s) => [
      s.name,
      s.points,
      s.scored - s.conceded,
      s.scored,
    ]),
    [
      ['A', 3, 6, 10],
      ['B', 3, -3, 7],
      ['C', 3, -3, 3],
    ],
  )
})

test('a Swiss championship keeps its start time while later pairings are still unknown', () => {
  const e = event({ format: 'swiss', playoff: true, rounds: 3, stations: 1 })
  const championship = (state: Tournament) =>
    tournamentBoard(state).matches.find((m) => m.kind === 'final')!
  assert.equal(championship(e).at, rules.start + 6 * rules.minutes * 60_000)
  const qualified = finish(e, 'swiss')
  assert.equal(championship(qualified).at, championship(e).at)
  assert.ok(championship(qualified).a)
})

test('knockout finalists earn win and loss records even in a two-entrant event', () => {
  const e = win(event({ names: ['A', 'B'] }), 'ko-1-1')
  assert.deepEqual(
    tournamentBoard(e).standings.map((p) => [
      p.seed,
      p.points,
      p.wins,
      p.losses,
    ]),
    [
      [1, 3, 1, 0],
      [2, 0, 0, 1],
    ],
  )
})
