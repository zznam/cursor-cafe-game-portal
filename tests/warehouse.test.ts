import test from 'node:test'
import assert from 'node:assert/strict'
import {
  deadSquares,
  encodeBoard,
  parseBoard,
  simulate,
  solved,
  step,
  transform,
  walkable,
} from '../lib/warehouse/board'
import {
  ROOMS,
  dailyRoom,
  firstPush,
  roomCode,
  warehouseUrl,
} from '../lib/warehouse/rooms'
import { search, solve } from '../lib/warehouse/solver'
import {
  appendMoves,
  emptyTrack,
  readTrack,
  recordStats,
} from '../lib/warehouse/history'

const first = parseBoard(ROOMS[0].text)
function answer(
  board = first,
  delivery?: { box: number; to: number },
  limit = 6500,
) {
  const iterator = search(board, board.start, limit, delivery)
  let next = iterator.next()
  while (!next.done) next = iterator.next()
  return next.value
}
test('every authored room has a replayable minimum-push solution and transforms preserve par', () => {
  for (const room of ROOMS) {
    const board = parseBoard(room.text),
      result = answer(board)
    assert.equal(result.status, 'solved', room.title)
    if (result.status !== 'solved') throw Error(room.title)
    const run = simulate(board, result.moves)!
    assert.equal(solved(board, run.state), true)
    assert.equal(run.pushes, result.pushes)
    assert.ok(firstPush(board, board.start, result.moves)?.approach)
    for (const operation of ['rotate', 'mirror'] as const) {
      const transformed = answer(parseBoard(transform(room.text, operation)))
      assert.equal(
        transformed.status === 'solved' && transformed.pushes,
        result.pushes,
      )
    }
  }
})
test('warehouse walks, blocks, pushes, matches bays and rejects moves after completion', () => {
  assert.equal(step(first, first.start, 'L'), undefined)
  assert.equal(walkable(first, first.start).has(first.start.boxes[0]), false)
  assert.equal(simulate(first, 'RR')?.pushes, 1)
  assert.equal(simulate(first, 'RRD'), undefined)
  assert.equal(simulate(first, 'X'), undefined)
  assert.equal(simulate(first, 'U'.repeat(2049)), undefined)
  assert.equal(roomCode(encodeBoard(first)), roomCode(ROOMS[0].text))
})
test('box targeting holds other crates stationary and distinguishes unreachable destinations and cutoffs', () => {
  const board = parseBoard(ROOMS[2].text)
  const a = answer(board, { box: 0, to: [...board.goals][0] })
  assert.equal(a.status, 'solved')
  if (a.status === 'solved')
    assert.deepEqual(simulate(board, a.moves)?.state.boxes, [
      [...board.goals][0],
      board.start.boxes[1],
    ])
  assert.equal(answer(board, { box: 0, to: 0 }).status, 'impossible')
  assert.equal(answer(board, undefined, 0).status, 'limit')
})
test('dead-square analysis detects wall traps and proves impossible starts', () => {
  const board = parseBoard('######\n#$---#\n#-@.-#\n#----#\n######')
  assert.ok(deadSquares(board).has(board.start.boxes[0]))
  assert.equal(answer(board).status, 'impossible')
  assert.ok(!deadSquares(first).has([...first.goals][0]))
})
test('daily reverse-pull generation is stable, varied and solvable across UTC boundaries', () => {
  const layouts = new Set()
  for (const date of [
    '2024-02-29',
    '2026-12-01',
    '2026-12-02',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ]) {
    const text = dailyRoom(date),
      board = parseBoard(text)
    layouts.add(text)
    assert.equal(text, dailyRoom(date))
    assert.ok(!solved(board, board.start))
    assert.equal(answer(board).status, 'solved')
  }
  assert.ok(layouts.size >= 4)
})
test('history validates stored moves and checkpoints, branches on new moves and ranks only valid proofs', () => {
  const saved = { line: 'RR', cursor: 1, checkpoint: 'U' }
  assert.deepEqual(readTrack(first, JSON.stringify(saved)), saved)
  assert.equal(appendMoves(first, saved, 'U')?.line, 'RU')
  assert.deepEqual(readTrack(first, '{"line":"LLU","cursor":9}'), emptyTrack)
  assert.equal(
    readTrack(first, JSON.stringify({ ...saved, checkpoint: 'L' })).checkpoint,
    undefined,
  )
  const stats = recordStats(first, ['URDR', 'RR', 'RR', 'XX'])
  assert.equal(stats.count, 2)
  assert.equal(stats.shortest?.moves, 'RR')
  assert.equal(stats.efficient?.pushes, 1)
  const url = new URL(
    warehouseUrl(ROOMS[0].text, 'Café & crates', 'RR'),
    'https://example.test',
  )
  assert.equal(url.searchParams.get('replay'), 'RR')
  assert.equal(url.searchParams.get('name'), 'Café & crates')
})
test('push and move records keep different solutions when the two goals disagree', () => {
  const longWalk = 'UD'.repeat(15) + 'RR'
  const shortDetour = 'URRRDLULLDRR'
  const stats = recordStats(first, [longWalk, shortDetour])
  assert.equal(stats.efficient?.moves, longWalk)
  assert.equal(stats.efficient?.pushes, 1)
  assert.equal(stats.shortest?.moves, shortDetour)
  assert.equal(stats.shortest?.pushes, 3)
})
test('blueprints reject invalid walls, disconnected tiles, counts and unsafe sizes', () => {
  for (const text of [
    '----',
    '#####\n#@--#\n##$.#\n#---#\n###-#',
    '#####\n#@@$#\n#..-#\n#####',
    '#######\n#@$.#-#\n#######\n#######',
    'z'.repeat(151),
  ])
    assert.throws(() => parseBoard(text))
})
test('a cancelled solver returns without changing play', async () => {
  const controller = new AbortController()
  controller.abort()
  assert.equal(await solve(first, first.start, controller.signal), undefined)
})
