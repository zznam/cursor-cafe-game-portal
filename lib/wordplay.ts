import { z } from 'zod'
import {
  DOMINOES,
  GRIDS,
  GROUPS,
  LADDERS,
  LEXICON,
  PHRASES,
  SQUARES,
  STUDY,
  TARGETS,
  WHEELS,
} from './wordplay-data'

export const MODES = {
  ladder: ['Word ladder', 'Change one letter per move to connect two words.'],
  deduction: [
    'Letter detective',
    'Identify a five-letter word in six guesses.',
  ],
  wheel: [
    'Pangram wheel',
    'Find words using the center letter and all seven letters in a pangram.',
  ],
  square: [
    'Crossing clues',
    'Fill a small crossword one intersecting clue at a time.',
  ],
  groups: ['Four of a kind', 'Sort sixteen words into four hidden families.'],
  cipher: ['Café cryptogram', 'Restore a café phrase by substituting letters.'],
  grid: [
    'Letter trail',
    'Trace four different words through neighboring tiles.',
  ],
  domino: [
    'Word dominoes',
    'Chain every word from its last letter to the next first letter.',
  ],
} as const
export type Mode = keyof typeof MODES
export type StudyCard = { clue: string; answer: string }
const word = z
  .string()
  .regex(/^[A-Z]+$/)
  .max(32)
const puzzleSchema = z
  .object({
    mode: z.enum([
      'ladder',
      'deduction',
      'wheel',
      'square',
      'groups',
      'cipher',
      'grid',
      'domino',
      'review',
    ]),
    seed: z.number().int().min(0).max(2147483647),
    hard: z.boolean().optional(),
    pair: z.tuple([word.length(4), word.length(4)]).optional(),
    cards: z
      .array(z.object({ clue: z.string().min(1).max(180), answer: word }))
      .min(1)
      .max(6)
      .optional(),
  })
  .refine((s) => s.mode !== 'review' || !!s.cards?.length)
  .refine(
    (s) =>
      !s.pair ||
      (s.mode === 'ladder' &&
        s.pair[0] !== s.pair[1] &&
        distances(s.pair[1]).has(s.pair[0])),
  )
export type Puzzle = z.infer<typeof puzzleSchema>
export const runSchema = z.object({
  id: z.uuid(),
  at: z.number().int().nonnegative(),
  title: z.string().min(1).max(100),
  puzzles: z.array(puzzleSchema).min(1).max(3),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  ghost: z.array(z.number().int().nonnegative()).optional(),
})
export const moveSchema = z.object({
  id: z.uuid(),
  run: z.uuid(),
  stage: z.number().int().min(0).max(2),
  at: z.number().int().nonnegative(),
  input: z.string().min(1).max(160),
})
export type WordRun = z.infer<typeof runSchema>
export type Move = z.infer<typeof moveSchema>
export const words = new Set(LEXICON.filter((w) => /^[A-Z]{3,5}$/.test(w)))
const four = [...words].filter((w) => w.length === 4)
const graph = new Map(four.map((w) => [w, [] as string[]]))
for (const w of four) {
  for (let i = 0; i < w.length; i++)
    for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const neighbor = w.slice(0, i) + c + w.slice(i + 1)
      if (c !== w[i] && graph.has(neighbor)) graph.get(w)!.push(neighbor)
    }
}
export const ladderWords = [...graph.keys()].sort()
export function distances(
  goal: string,
  blocked: ReadonlySet<string> = new Set(),
) {
  const result = new Map<string, number>()
  if (!graph.has(goal) || blocked.has(goal)) return result
  result.set(goal, 0)
  const queue = [goal]
  for (let i = 0; i < queue.length; i++) {
    for (const next of graph.get(queue[i])!)
      if (!result.has(next) && !blocked.has(next)) {
        result.set(next, result.get(queue[i])! + 1)
        queue.push(next)
      }
  }
  return result
}
export function routes(
  from: string,
  to: string,
  blocked: ReadonlySet<string> = new Set(),
) {
  const dist = distances(to, blocked),
    length = dist.get(from)
  const paths: string[][] = []
  function walk(path: string[]) {
    const last = path[path.length - 1]
    if (paths.length >= 8) return
    if (last === to) {
      paths.push(path)
      return
    }
    for (const n of graph.get(last) ?? [])
      if (dist.get(n) === dist.get(last)! - 1) walk([...path, n])
  }
  if (length !== undefined) walk([from])
  return { length, paths }
}
export function customLadder(a: string, b: string): Puzzle {
  const from = a.trim().toUpperCase(),
    to = b.trim().toUpperCase()
  if (from === to || !graph.has(from) || !graph.has(to))
    throw new Error(
      'Choose two different four-letter words from the local word list.',
    )
  if (!distances(to).has(from))
    throw new Error(
      'These words have no connecting route. Choose a different endpoint.',
    )
  return { mode: 'ladder', seed: 0, pair: [from, to] }
}
export function ladderPair(p: Puzzle): readonly [string, string] {
  return p.pair ?? LADDERS[p.seed % LADDERS.length]
}
export type Mark = 'correct' | 'present' | 'absent'
export function marks(guess: string, answer: string): Mark[] {
  const result: Mark[] = Array(guess.length).fill('absent'),
    left = answer.split('')
  for (let i = 0; i < guess.length; i++)
    if (guess[i] === left[i]) {
      result[i] = 'correct'
      left[i] = ''
    }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] === 'correct') continue
    const j = left.indexOf(guess[i])
    if (j !== -1) {
      result[i] = 'present'
      left[j] = ''
    }
  }
  return result
}
export function gridPath(board: string[], guess: string): number[] | null {
  function trace(path: number[], i: number): number[] | null {
    if (path.length === guess.length) return path
    const prev = path.at(-1)
    for (let n = 0; n < board.length; n++) {
      if (board[n] !== guess[i] || path.includes(n)) continue
      if (
        prev !== undefined &&
        (Math.abs(Math.floor(prev / 3) - Math.floor(n / 3)) > 1 ||
          Math.abs((prev % 3) - (n % 3)) > 1)
      )
        continue
      const found = trace([...path, n], i + 1)
      if (found) return found
    }
    return null
  }
  return guess.length >= 3 && guess.length <= 9 ? trace([], 0) : null
}
export function cipherText(p: Puzzle) {
  const plain = PHRASES[p.seed % PHRASES.length],
    offset = (p.seed % 25) + 1
  return {
    plain,
    code: [...plain]
      .map((c) =>
        c === ' '
          ? ' '
          : String.fromCharCode(65 + ((c.charCodeAt(0) - 65 + offset) % 26)),
      )
      .join(''),
  }
}
export function mix<T>(items: readonly T[], seed: number) {
  const result = [...items]
  let state = (seed ^ 0x9e3779b9) >>> 0
  for (let i = result.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = state % (i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
const modes = Object.keys(MODES) as Mode[]
export function dailyCircuit(date: string, today: string) {
  const t = Date.parse(date + 'T00:00:00Z')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(t) ||
    new Date(t).toISOString().slice(0, 10) !== date ||
    date > today
  )
    throw new Error('Choose today or a valid past UTC date.')
  const day = Math.floor(t / 86400000)
  return [0, 1, 2].map((i) => ({
    mode: modes[(((day + i * 3) % modes.length) + modes.length) % modes.length],
    seed: Math.abs(day * 17 + i * 11),
  }))
}
export function newRound(p: Puzzle) {
  return {
    entries: [] as string[],
    cells: Array<string>(9).fill(''),
    mapping: {} as Record<string, string>,
    mistakes: 0,
    hints: 0,
    score: 0,
    won: false,
    lost: false,
    note: '',
    missed: [] as StudyCard[],
    step: 0,
    actions: 0,
    mode: p.mode,
  }
}
export type Board = ReturnType<typeof newRound>
export function play(
  p: Puzzle,
  current: Board,
  input: string,
): { board: Board; error?: string } {
  const reject = (error: string) => ({ board: current, error })
  if (current.won || current.lost) return reject('This board is finished.')
  const b: Board = {
    ...current,
    entries: [...current.entries],
    cells: [...current.cells],
    mapping: { ...current.mapping },
    missed: [...current.missed],
    note: '',
    actions: current.actions + 1,
  }
  const v = input.trim().toUpperCase(),
    already = () => reject('You already played that word or combination.')
  if (!v || v.length > 160) return reject('Enter a move.')
  if (p.mode === 'ladder') {
    const [from, to] = ladderPair(p),
      last = b.entries.at(-1) ?? from
    if (v === ':HINT') {
      const visited = new Set([from, ...b.entries])
      visited.delete(last)
      const next = routes(last, to, visited).paths[0]?.[1]
      if (!next)
        return reject(
          'This path is blocked. Undo the last move and explore a different branch.',
        )
      b.hints++
      b.note = 'A shortest legal route continues with ' + next + '.'
    } else if (v === ':UNDO') {
      if (!b.entries.length) return reject('You are at the starting word.')
      b.entries.pop()
      b.note = 'Last move undone.'
    } else {
      if (!graph.get(last)?.includes(v))
        return reject(
          'Use a four-letter dictionary word exactly one letter away from ' +
            last +
            '.',
        )
      if (v === from || b.entries.includes(v))
        return reject('Choose a new word on this path.')
      b.entries.push(v)
      b.won = v === to
    }
  } else if (p.mode === 'deduction') {
    const target = TARGETS[p.seed % TARGETS.length]
    if (v.length !== 5 || !words.has(v))
      return reject('Enter a five-letter word from the local dictionary.')
    if (b.entries.includes(v)) return already()
    if (
      p.hard &&
      b.entries.some(
        (previous) =>
          marks(previous, v).join() !== marks(previous, target).join(),
      )
    )
      return reject(
        'That word conflicts with earlier letter evidence, including letter counts.',
      )
    b.entries.push(v)
    b.won = v === target
    b.lost = !b.won && b.entries.length === 6
    if (b.lost)
      b.missed.push({
        clue:
          'The hidden word in your letter detective round started with ' +
          target.slice(0, 2) +
          '.',
        answer: target,
      })
  } else if (p.mode === 'wheel') {
    const wheel = WHEELS[p.seed % WHEELS.length]
    if (v.length < 4 || !v.includes(wheel.center))
      return reject(
        'Use at least four letters, including ' + wheel.center + '.',
      )
    if (!wheel.words.includes(v))
      return reject('This word is outside the wheel’s curated list.')
    if (b.entries.includes(v)) return already()
    b.entries.push(v)
    b.score += v.length + (new Set(v).size === 7 ? 7 : 0)
    b.won =
      b.entries.length >= 3 && b.entries.some((w) => new Set(w).size === 7)
  } else if (p.mode === 'square') {
    const square = SQUARES[p.seed % SQUARES.length],
      m = /^([AD])([1-3])=([A-Z]{3})$/.exec(v)
    if (!m) return reject('Choose a clue and enter three letters.')
    const i = Number(m[2]) - 1,
      indices = [0, 1, 2].map((n) => (m[1] === 'A' ? 3 * i + n : 3 * n + i))
    const answer = indices.map((n) => square.rows.join('')[n]).join('')
    if (indices.every((n) => b.cells[n]))
      return reject('That clue is already filled.')
    if (m[3] !== answer) {
      b.mistakes++
      b.note = 'That answer does not fit this clue.'
      b.missed.push({
        clue: (m[1] === 'A' ? square.across : square.down)[i],
        answer,
      })
    } else {
      indices.forEach((n, j) => {
        b.cells[n] = answer[j]
      })
      b.won = b.cells.every(Boolean)
      b.note = 'Crossing letters filled.'
    }
  } else if (p.mode === 'groups') {
    const groups = GROUPS[p.seed % GROUPS.length],
      selected = [...new Set(v.split(','))].sort()
    const open = groups.filter((group) => !b.entries.includes(group[0]))
    if (
      selected.length !== 4 ||
      selected.some((w) => !open.some((group) => group.slice(1).includes(w)))
    )
      return reject('Choose four unsolved words.')
    const group = open.find((group) =>
      selected.every((w) => group.slice(1).includes(w)),
    )
    if (group) {
      b.entries.push(group[0])
      b.note = group[0]
      b.won = b.entries.length === 4
    } else {
      b.mistakes++
      b.note = open.some(
        (g) => selected.filter((w) => g.includes(w)).length === 3,
      )
        ? 'One word away.'
        : 'Those four do not form a family.'
      b.lost = b.mistakes >= 4
    }
  } else if (p.mode === 'cipher') {
    const { plain, code } = cipherText(p),
      m = /^([A-Z])=([A-Z]?)$/.exec(v)
    if (!m || !code.includes(m[1]))
      return reject('Choose an encoded letter and a replacement.')
    if (
      m[2] &&
      Object.entries(b.mapping).some(
        ([key, val]) => key !== m[1] && val === m[2],
      )
    )
      return reject(
        'That replacement is already assigned. Clear its old slot first.',
      )
    if (m[2] === b.mapping[m[1]] || (!m[2] && !b.mapping[m[1]]))
      return reject('Choose a different replacement.')
    if (m[2]) b.mapping[m[1]] = m[2]
    else delete b.mapping[m[1]]
    b.won = [...code].every((c, i) => c === ' ' || b.mapping[c] === plain[i])
  } else if (p.mode === 'grid') {
    if (!words.has(v) || !gridPath(GRIDS[p.seed % GRIDS.length], v))
      return reject(
        'Trace a local dictionary word of at least three letters using neighboring tiles once each.',
      )
    if (b.entries.includes(v)) return already()
    b.entries.push(v)
    b.score += v.length
    b.won = b.entries.length === 4
  } else if (p.mode === 'domino') {
    const tiles = DOMINOES[p.seed % DOMINOES.length],
      last = b.entries.at(-1)
    if (v === 'UNDO') {
      if (!last) return reject('The chain is empty.')
      b.entries.pop()
    } else {
      if (!tiles.includes(v) || b.entries.includes(v))
        return reject('Choose an unused word tile.')
      if (last && last.at(-1) !== v[0])
        return reject('The next tile must begin with ' + last.at(-1) + '.')
      b.entries.push(v)
      b.won = b.entries.length === tiles.length
    }
  } else {
    const cards = p.cards!,
      card = cards[b.step]
    if (!/^[A-Z]+$/.test(v))
      return reject('Enter a word using English letters.')
    if (v === card.answer) {
      b.step++
      b.won = b.step === cards.length
      b.note = 'Correct.'
    } else {
      b.mistakes++
      b.note =
        'Try again. The answer starts with ' +
        card.answer[0] +
        ' and has ' +
        card.answer.length +
        ' letters.'
      b.missed.push(card)
    }
  }
  return { board: b }
}
export function projectRun(run: WordRun, moves: Move[]) {
  const boards = run.puzzles.map(newRound),
    history: { move: Move; board: Board }[] = [],
    splits: number[] = []
  let stage = 0
  const seen = new Set<string>()
  for (const m of moves
    .filter((m) => m.run === run.id && m.at >= run.at)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))) {
    if (seen.has(m.id) || stage >= boards.length || m.stage !== stage) continue
    seen.add(m.id)
    const played = play(run.puzzles[stage], boards[stage], m.input)
    if (played.error) continue
    boards[stage] = played.board
    history.push({ move: m, board: played.board })
    splits.push(m.at - run.at)
    if (played.board.lost) break
    if (played.board.won) stage++
  }
  return {
    boards,
    history,
    splits,
    stage,
    status:
      stage === boards.length ? 'won' : boards[stage].lost ? 'lost' : 'playing',
  } as const
}
export function correctionCards(missed: StudyCard[], seed: number) {
  const dedup = (cards: StudyCard[]) => [
    ...new Map(cards.map((c) => [c.clue, c])).values(),
  ]
  const personal = mix(dedup(missed), seed)
  return dedup([...personal, ...mix(STUDY, seed)]).slice(0, 3)
}
