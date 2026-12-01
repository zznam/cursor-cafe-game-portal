import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cipherText,
  correctionCards,
  customLadder,
  dailyCircuit,
  gridPath,
  ladderPair,
  marks,
  mix,
  newRound,
  play,
  projectRun,
  routes,
  runSchema,
  words,
  type Move,
  type Puzzle,
  type WordRun,
} from '../lib/wordplay'
import {
  DOMINOES,
  GRIDS,
  GROUPS,
  LADDERS,
  PHRASES,
  SQUARES,
  TARGETS,
  WHEELS,
} from '../lib/wordplay-data'

function runMoves(p: Puzzle, moves: string[]) {
  let board = newRound(p)
  for (const input of moves) {
    const next = play(p, board, input)
    assert.equal(next.error, undefined, input + ' should be legal')
    board = next.board
  }
  return board
}
test('every authored ladder is connected, all reported routes are optimal, and alternate paths win', () => {
  for (let i = 0; i < LADDERS.length; i++) {
    const p: Puzzle = { mode: 'ladder', seed: i },
      [a, b] = ladderPair(p),
      workshop = routes(a, b)
    assert.ok(workshop.length)
    for (const path of workshop.paths) {
      assert.equal(path.length, workshop.length + 1)
      assert.equal(runMoves(p, path.slice(1)).won, true)
    }
  }
  assert.ok(routes('COLD', 'WARM').paths.length >= 2)
  assert.throws(() => customLadder('CAT', 'DOG'))
  assert.throws(() => customLadder('COLD', 'cold'))
  assert.throws(() => customLadder('WXYZ', 'WARM'))
})
test('custom ladder normalization and hint word completion are independent of coach commands', () => {
  const p = customLadder(' tint ', 'hint'),
    initial = newRound(p)
  assert.deepEqual(p.pair, ['TINT', 'HINT'])
  assert.equal(play(p, initial, ':HINT').board.won, false)
  assert.equal(play(p, initial, 'HINT').board.won, true)
  assert.match(play(p, initial, 'LAME').error!, /one letter/)
  assert.equal(play(p, initial, ':UNDO').board, initial)
  const path = customLadder('COLD', 'WARM'),
    entered = runMoves(path, ['CORD', 'WORD'])
  const hint = play(path, entered, ':HINT').board.note
  assert.doesNotMatch(hint, /COLD|CORD|WORD/)
  assert.deepEqual(play(path, entered, ':UNDO').board.entries, ['CORD'])
  // A visited word never appears in an explorer path, even if blocking it disconnects the graph.
  assert.equal(
    routes('HINT', 'WARM', new Set(['TINT', 'MINT', 'LINT'])).paths.length,
    0,
  )
})
test('duplicate-safe deduction feedback allocates exact matches first and consumes each unmatched letter once', () => {
  assert.deepEqual(marks('ALLEY', 'APPLE'), [
    'correct',
    'present',
    'absent',
    'present',
    'absent',
  ])
  assert.deepEqual(marks('CACAO', 'COCOA'), [
    'correct',
    'present',
    'correct',
    'absent',
    'present',
  ])
  assert.ok(TARGETS.every((w) => words.has(w) && w.length === 5))
  for (let i = 0; i < TARGETS.length; i++)
    assert.equal(
      runMoves({ mode: 'deduction', seed: i }, [TARGETS[i]]).won,
      true,
    )
})
test('evidence-only deduction rejects impossible counts, loss closes after six guesses, and wrong submits preserve state', () => {
  const p: Puzzle = { mode: 'deduction', seed: 0, hard: true },
    board = runMoves(p, ['ALLEY'])
  assert.match(play(p, board, 'BELLE').error!, /conflicts/)
  assert.equal(play(p, board, 'APPLE').board.won, true)
  assert.equal(play(p, board, 'ALIENX').board, board)
  const normal: Puzzle = { mode: 'deduction', seed: 0 },
    lost = runMoves(normal, [
      'COCOA',
      'LATTE',
      'BERRY',
      'CREAM',
      'ROAST',
      'YEAST',
    ])
  assert.equal(lost.lost, true)
  assert.equal(lost.missed[0].answer, 'APPLE')
  assert.ok(play(normal, lost, 'APPLE').error)
})
test('all pangram wheels enforce center, dictionary, unique words and a seven-letter solve condition', () => {
  for (const [i, w] of WHEELS.entries()) {
    const p: Puzzle = { mode: 'wheel', seed: i }
    assert.equal(new Set(w.pangram).size, 7)
    const other = w.words.filter((x) => new Set(x).size < 7).slice(0, 2)
    const partial = runMoves(p, other)
    assert.equal(partial.won, false)
    assert.ok(play(p, partial, other[0]).error)
    assert.ok(play(p, partial, 'ZZZZ').error)
    assert.ok(play(p, partial, w.center).error)
    const board = play(p, partial, w.pangram).board
    assert.ok(board.won)
    assert.ok(board.score >= w.pangram.length + 7)
  }
})
test('all three crossword boards have real crossing words; guesses update intersections and missed clues transfer to review', () => {
  for (const [seed, s] of SQUARES.entries()) {
    const p: Puzzle = { mode: 'square', seed }
    const down = [0, 1, 2].map((i) => s.rows.map((row) => row[i]).join(''))
    assert.equal(new Set([...down, ...s.rows]).size, 6)
    assert.ok([...down, ...s.rows].every((w) => words.has(w)))
    const board = runMoves(p, ['A1=ZZZ', 'A1=' + s.rows[0], 'D1=' + down[0]])
    assert.equal(board.missed[0].answer, s.rows[0])
    assert.equal(board.cells[3], s.rows[1][0])
    assert.ok(play(p, board, 'A1=' + s.rows[0]).error)
    assert.equal(
      runMoves(
        p,
        down.map((v, j) => 'D' + (j + 1) + '=' + v),
      ).won,
      true,
    )
  }
})
test('semantic families accept arrangements in any order, give near-miss feedback and have a finite loss state', () => {
  for (const [seed, groups] of GROUPS.entries()) {
    const p: Puzzle = { mode: 'groups', seed },
      near = [...groups[0].slice(1, 4), groups[1][1]].join(',')
    assert.equal(new Set(groups.flatMap((g) => g.slice(1))).size, 16)
    assert.match(runMoves(p, [near]).note, /One word away/)
    assert.equal(runMoves(p, Array(4).fill(near)).lost, true)
    assert.ok(play(p, newRound(p), 'NOT,A,REAL,GROUP').error)
    assert.equal(
      runMoves(
        p,
        [...groups].reverse().map((g) => g.slice(1).reverse().join(',')),
      ).won,
      true,
    )
  }
})
test('substitution ciphers apply letters globally, reject conflicting assignments, allow clearing and solve every phrase', () => {
  for (let seed = 0; seed < PHRASES.length; seed++) {
    const p: Puzzle = { mode: 'cipher', seed },
      { code, plain } = cipherText(p),
      nums = [...new Set(code.replaceAll(' ', ''))]
    const state = runMoves(p, [nums[0] + '=Z'])
    assert.ok(play(p, state, nums[1] + '=Z').error)
    assert.equal(
      play(p, state, nums[0] + '=').board.mapping[nums[0]],
      undefined,
    )
    assert.ok(
      runMoves(
        p,
        nums.map((c) => c + '=' + plain[code.indexOf(c)]),
      ).won,
    )
  }
})
test('all letter trail boards support at least four independent dictionary paths with legal nonrepeating cells', () => {
  for (const [seed, grid] of GRIDS.entries()) {
    const p: Puzzle = { mode: 'grid', seed },
      targets = [...words].filter((w) => gridPath(grid, w)).slice(0, 4)
    assert.equal(targets.length, 4)
    for (const w of targets) {
      const path = gridPath(grid, w)!
      assert.equal(new Set(path).size, w.length)
      assert.equal(path.map((i) => grid[i]).join(''), w)
    }
    assert.equal(runMoves(p, targets).won, true)
    assert.ok(play(p, runMoves(p, [targets[0]]), targets[0]).error)
    assert.equal(gridPath(grid, 'ZZZZ'), null)
  }
  assert.equal(
    gridPath(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'], 'ABA'),
    null,
  )
  assert.equal(
    gridPath(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'], 'ACF'),
    null,
  )
})
test('every word domino rack has a full chain, can be backtracked and never reuses a tile', () => {
  for (const [seed, chain] of DOMINOES.entries()) {
    const p: Puzzle = { mode: 'domino', seed }
    assert.ok(runMoves(p, chain).won)
    assert.deepEqual(runMoves(p, [chain[0], chain[1], 'UNDO']).entries, [
      chain[0],
    ])
    assert.ok(play(p, runMoves(p, [chain[0]]), chain[0]).error)
    assert.deepEqual(mix(chain, seed).sort(), [...chain].sort())
  }
})
test('UTC circuits are reproducible, change across consecutive dates and reject nonleap and future dates', () => {
  const first = dailyCircuit('2024-02-29', '2026-12-02')
  assert.equal(new Set(first.map((p) => p.mode)).size, 3)
  assert.deepEqual(first, dailyCircuit('2024-02-29', '2027-01-01'))
  assert.notDeepEqual(first, dailyCircuit('2024-03-01', '2026-12-02'))
  assert.throws(() => dailyCircuit('2025-02-29', '2026-12-02'))
  assert.throws(() => dailyCircuit('2027-01-01', '2026-12-02'))
})
test('cross-tab move replay deduplicates evidence, reconstructs immutable snapshots and compares ordered ghost splits', () => {
  const run: WordRun = {
    id: crypto.randomUUID(),
    at: 100,
    title: 'Circuit',
    puzzles: [customLadder('TINT', 'HINT'), { mode: 'deduction', seed: 0 }],
  }
  const move = (input: string, at: number, stage: number): Move => ({
    id: crypto.randomUUID(),
    run: run.id,
    input,
    at,
    stage,
  })
  const a = move('HINT', 110, 0),
    b = move('ALLEY', 151, 1),
    c = move('APPLE', 170, 1)
  const first = projectRun(run, [
    a,
    c,
    b,
    a,
    move('APPLE', 103, 1),
    move('FOOD', 80, 0),
  ])
  assert.equal(first.status, 'won')
  assert.equal(first.stage, 2)
  assert.deepEqual(first.splits, [10, 51, 70])
  assert.equal(first.history[1].board.won, false)
  assert.deepEqual(first.history[1].board.entries, ['ALLEY'])
  const ghost = {
    ...run,
    id: crypto.randomUUID(),
    at: 190,
    ghost: first.splits,
  }
  const second = projectRun(ghost, [{ ...a, run: ghost.id, at: 194 }])
  assert.equal(second.stage, 1)
  assert.equal(second.splits[0], 4)
  assert.equal(ghost.ghost[0], 10)
  assert.equal(
    runSchema.safeParse({
      ...run,
      puzzles: [{ mode: 'ladder', seed: 0, pair: ['ZZZZ', 'AAAA'] }],
    }).success,
    false,
  )
})
test('correction decks prioritize distinct missed clues and require a correct recall for every card', () => {
  const personal = { clue: 'Feline house pet', answer: 'CAT' }
  const cards = correctionCards([personal, personal], 0)
  assert.equal(cards[0].answer, 'CAT')
  assert.equal(cards.length, 3)
  const p: Puzzle = { mode: 'review', seed: 0, cards },
    wrong = runMoves(p, ['DOG'])
  assert.equal(wrong.step, 0)
  assert.equal(wrong.missed.length, 1)
  assert.ok(
    runMoves(
      p,
      cards.map((c) => c.answer),
    ).won,
  )
})
