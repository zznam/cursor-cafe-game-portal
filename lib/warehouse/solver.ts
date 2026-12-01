import {
  MOVES,
  deadSquares,
  neighbor,
  open,
  opposite,
  solved,
  walkable,
  type Board,
  type Position,
} from './board'

type Node = { state: Position; parent: number; leg: string; pushes: number }
export type Solution =
  | { status: 'solved'; moves: string; pushes: number }
  | { status: 'impossible' }
  | { status: 'limit' }
function trace(nodes: Node[], index: number) {
  const legs: string[] = []
  for (; index > 0; index = nodes[index].parent) legs.push(nodes[index].leg)
  return legs.reverse().join('')
}

/** Search legal pushes breadth-first. Walking around a room costs zero pushes. */
export function* search(
  board: Board,
  start = board.start,
  limit = 6500,
  delivery?: { box: number; to: number },
): Generator<void, Solution> {
  const dead = deadSquares(board)
  const nodes: Node[] = [{ state: start, parent: -1, leg: '', pushes: 0 }]
  const seen = new Set<string>()
  for (let index = 0; index < nodes.length; index++) {
    if (index && index % 80 === 0) yield
    const { state, pushes } = nodes[index]
    if (
      delivery
        ? state.boxes[delivery.box] === delivery.to
        : solved(board, state)
    )
      return { status: 'solved', moves: trace(nodes, index), pushes }
    if (
      solved(board, state) ||
      (!delivery && state.boxes.some((box) => dead.has(box)))
    )
      continue
    const paths = walkable(board, state)
    const boxes = delivery
      ? state.boxes
      : [...state.boxes].sort((a, b) => a - b)
    const key = Math.min(...paths.keys()) + '/' + boxes.join(',')
    if (seen.has(key)) continue
    seen.add(key)
    if (seen.size > limit) return { status: 'limit' }
    if (nodes.length > limit * 16) return { status: 'limit' }
    for (const [boxIndex, box] of state.boxes.entries()) {
      if (delivery && boxIndex !== delivery.box) continue
      for (const move of MOVES) {
        const dest = neighbor(board, box, move)
        const path = paths.get(neighbor(board, box, opposite[move]))
        if (
          path === undefined ||
          !open(board, dest) ||
          state.boxes.includes(dest) ||
          (!delivery && dead.has(dest))
        )
          continue
        const next = state.boxes.slice()
        next[boxIndex] = dest
        nodes.push({
          state: { player: box, boxes: next },
          parent: index,
          leg: path + move,
          pushes: pushes + 1,
        })
      }
    }
  }
  return { status: 'impossible' }
}
export async function solve(
  board: Board,
  state: Position,
  signal: AbortSignal,
  delivery?: { box: number; to: number },
) {
  const iterator = search(board, state, 6500, delivery)
  while (!signal.aborted) {
    const result = iterator.next()
    if (result.done) return result.value
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }
}
