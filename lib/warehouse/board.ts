export const MOVES = ['U', 'R', 'D', 'L'] as const
export type Direction = (typeof MOVES)[number]
export type Position = { player: number; boxes: number[] }
export type Board = {
  width: number
  height: number
  walls: Set<number>
  goals: Set<number>
  start: Position
}
export const MAX_MOVES = 2048

export function neighbor(board: Board, cell: number, move: Direction) {
  const { width, height } = board
  if (move === 'L') return cell % width ? cell - 1 : -1
  if (move === 'R') return cell % width < width - 1 ? cell + 1 : -1
  if (move === 'U') return cell >= width ? cell - width : -1
  return cell < width * (height - 1) ? cell + width : -1
}
export const opposite: Record<Direction, Direction> = {
  U: 'D',
  D: 'U',
  L: 'R',
  R: 'L',
}
export const open = (board: Board, cell: number) =>
  cell >= 0 && !board.walls.has(cell)

export function walkable(board: Board, state: Position) {
  const paths = new Map([[state.player, '']])
  const queue = [state.player]
  const boxes = new Set(state.boxes)
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i]
    for (const move of MOVES) {
      const next = neighbor(board, current, move)
      if (!open(board, next) || boxes.has(next) || paths.has(next)) continue
      paths.set(next, paths.get(current)! + move)
      queue.push(next)
    }
  }
  return paths
}

/** Standard Sokoban notation, with '-' allowed as an explicit empty floor tile. */
export function parseBoard(text: string): Board {
  if (text.length > 150) throw new Error('Boards may be up to 10 by 10 tiles.')
  const rows = text
    .replaceAll('\r', '')
    .replace(/^\n+|\n+$/g, '')
    .split('\n')
  const width = rows[0]?.length ?? 0
  if (
    rows.length < 4 ||
    rows.length > 10 ||
    width < 4 ||
    width > 10 ||
    rows.some((r) => r.length !== width)
  )
    throw new Error('Use a rectangular board between 4 and 10 tiles per side.')
  const board: Board = {
    width,
    height: rows.length,
    walls: new Set(),
    goals: new Set(),
    start: { player: -1, boxes: [] },
  }
  for (const [y, row] of rows.entries())
    for (const [x, tile] of [...row].entries()) {
      const cell = y * width + x
      if (!'#-.@$*+ '.includes(tile))
        throw new Error('Use only wall, floor, goal, crate and player tiles.')
      if (tile === '#') {
        board.walls.add(cell)
        continue
      }
      if (!x || !y || x === width - 1 || y === rows.length - 1)
        throw new Error('Enclose the board with walls.')
      if ('.*+'.includes(tile)) board.goals.add(cell)
      if ('$*'.includes(tile)) board.start.boxes.push(cell)
      if ('@+'.includes(tile)) {
        if (board.start.player !== -1)
          throw new Error('Place exactly one porter.')
        board.start.player = cell
      }
    }
  if (board.start.player < 0) throw new Error('Place exactly one porter.')
  if (
    !board.goals.size ||
    board.goals.size > 4 ||
    board.goals.size !== board.start.boxes.length
  )
    throw new Error(
      'Place one to four crates and the same number of loading bays.',
    )
  if (
    walkable(board, { player: board.start.player, boxes: [] }).size !==
    width * rows.length - board.walls.size
  )
    throw new Error('Connect every floor tile to the porter’s room.')
  return board
}
export function tileAt(board: Board, state: Position, cell: number) {
  if (board.walls.has(cell)) return '#'
  if (state.player === cell) return board.goals.has(cell) ? '+' : '@'
  if (state.boxes.includes(cell)) return board.goals.has(cell) ? '*' : '$'
  return board.goals.has(cell) ? '.' : '-'
}
export function encodeBoard(board: Board, state = board.start) {
  return Array.from({ length: board.height }, (_, y) =>
    Array.from({ length: board.width }, (_, x) =>
      tileAt(board, state, y * board.width + x),
    ).join(''),
  ).join('\n')
}
export function solved(board: Board, state: Position) {
  return state.boxes.every((cell) => board.goals.has(cell))
}
export function step(board: Board, state: Position, move: Direction) {
  const player = neighbor(board, state.player, move)
  if (!open(board, player)) return
  if (!state.boxes.includes(player))
    return { state: { player, boxes: state.boxes }, push: false }
  const target = neighbor(board, player, move)
  if (!open(board, target) || state.boxes.includes(target)) return
  return {
    state: {
      player,
      boxes: state.boxes.map((box) => (box === player ? target : box)),
    },
    push: true,
  }
}
export function simulate(board: Board, moves: string, state = board.start) {
  if (moves.length > MAX_MOVES || /[^URDL]/.test(moves)) return
  let pushes = 0
  for (const move of moves) {
    if (solved(board, state)) return
    const next = step(board, state, move as Direction)
    if (!next) return
    state = next.state
    if (next.push) pushes++
  }
  return { state, pushes }
}
export function transform(text: string, rotation: 'rotate' | 'mirror') {
  const rows = text.split('\n')
  return (
    rotation === 'mirror'
      ? rows.map((row) => [...row].reverse().join(''))
      : Array.from({ length: rows[0].length }, (_, x) =>
          rows
            .map((row) => row[x])
            .reverse()
            .join(''),
        )
  ).join('\n')
}

/** Trace every square a crate could reach a goal from, ignoring other crates. */
export function deadSquares(board: Board) {
  const viable = new Set(board.goals)
  const queue = [...viable]
  for (let i = 0; i < queue.length; i++)
    for (const move of MOVES) {
      const before = neighbor(board, queue[i], move)
      if (
        !open(board, before) ||
        viable.has(before) ||
        !open(board, neighbor(board, before, move))
      )
        continue
      viable.add(before)
      queue.push(before)
    }
  return new Set(
    Array.from({ length: board.width * board.height }, (_, i) => i).filter(
      (i) => open(board, i) && !viable.has(i),
    ),
  )
}
