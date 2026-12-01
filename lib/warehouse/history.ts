import { MAX_MOVES, simulate, solved, type Board } from './board'
export type Track = { line: string; cursor: number; checkpoint?: string }
export const emptyTrack: Track = { line: '', cursor: 0 }
export function readTrack(board: Board, raw: string) {
  try {
    const data = JSON.parse(raw)
    if (
      typeof data?.line !== 'string' ||
      !Number.isInteger(data.cursor) ||
      data.cursor < 0 ||
      data.cursor > data.line.length ||
      !simulate(board, data.line)
    )
      return emptyTrack
    const checkpoint =
      typeof data.checkpoint === 'string' && simulate(board, data.checkpoint)
        ? data.checkpoint
        : undefined
    return { line: data.line, cursor: data.cursor, checkpoint } as Track
  } catch {
    return emptyTrack
  }
}
export function appendMoves(
  board: Board,
  track: Track,
  extra: string,
): Track | undefined {
  const line = track.line.slice(0, track.cursor) + extra
  if (!extra || line.length > MAX_MOVES || !simulate(board, line)) return
  return { ...track, line, cursor: line.length }
}
export function recordStats(board: Board, paths: Iterable<string>) {
  const finishes = [...new Set(paths)].flatMap((moves) => {
    const run = simulate(board, moves)
    return run && solved(board, run.state)
      ? [{ moves, pushes: run.pushes }]
      : []
  })
  const efficient = finishes
    .slice()
    .sort((a, b) => a.pushes - b.pushes || a.moves.length - b.moves.length)[0]
  const shortest = finishes
    .slice()
    .sort((a, b) => a.moves.length - b.moves.length || a.pushes - b.pushes)[0]
  return { efficient, shortest, count: finishes.length }
}
