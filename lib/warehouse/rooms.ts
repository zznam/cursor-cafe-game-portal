import { hashSeed, seededRandom } from '../daily'
import {
  MOVES,
  encodeBoard,
  neighbor,
  open,
  opposite,
  parseBoard,
  solved,
  walkable,
  type Board,
  type Position,
} from './board'

export const ROOMS = [
  {
    id: 'counter',
    title: 'Counter service',
    text: '######\n#----#\n#@-$.#\n#----#\n######',
  },
  {
    id: 'corner',
    title: 'Round the corner',
    text: '######\n#--.-#\n#--$-#\n#@---#\n######',
  },
  {
    id: 'double',
    title: 'Double delivery',
    text: '#######\n#-----#\n#@-$.-#\n#--$.-#\n#-----#\n#######',
  },
  {
    id: 'aisle',
    title: 'Narrow aisle',
    text: '########\n#-----##\n#@-$--.#\n#-##---#\n#--$-.-#\n#------#\n########',
  },
  {
    id: 'store',
    title: 'Back of house',
    text: '########\n#--..--#\n#--$$--#\n#-#--#-#\n#---@--#\n########',
  },
  {
    id: 'rush',
    title: 'Morning rush',
    text: '########\n#---...#\n#-$-$--#\n#---$--#\n#--@---#\n########',
  },
]

/** Start with delivered crates and reverse only legal pushes. The reverse of every scramble is a proof. */
export function dailyRoom(date: string) {
  const random = seededRandom(hashSeed('warehouse-v1-' + date))
  const board = parseBoard(
    '########\n#------#\n#--*---#\n#---#--#\n#--@-*-#\n#------#\n########',
  )
  let state = board.start
  let best = state,
    bestDistance = -1
  const seen = new Set<string>()
  for (let i = 0; i < 30; i++) {
    const reachable = walkable(board, state)
    const candidates: Position[] = []
    for (const [index, box] of state.boxes.entries())
      for (const direction of MOVES) {
        const side = neighbor(board, box, direction)
        if (!reachable.has(side)) continue
        const backing = neighbor(board, side, direction)
        if (!open(board, backing) || state.boxes.includes(backing)) continue
        const boxes = state.boxes.slice()
        boxes[index] = side
        if (!seen.has(backing + ':' + boxes.join(',')))
          candidates.push({ player: backing, boxes })
      }
    if (!candidates.length) break
    state = candidates[Math.floor(random() * candidates.length)]
    seen.add(state.player + ':' + state.boxes.join(','))
    const distance = state.boxes.reduce(
      (sum, box) =>
        sum +
        Math.min(
          ...[...board.goals].map(
            (g) =>
              Math.abs((g % board.width) - (box % board.width)) +
              Math.abs(
                Math.floor(g / board.width) - Math.floor(box / board.width),
              ),
          ),
        ),
      0,
    )
    if (!solved(board, state) && distance >= bestDistance) {
      best = state
      bestDistance = distance
    }
  }
  return encodeBoard(board, best)
}
export const roomCode = (text: string) =>
  encodeBoard(parseBoard(text)).replaceAll('\n', '/')
export function warehouseUrl(text: string, name: string, replay = '') {
  const params = new URLSearchParams({
    board: roomCode(text),
    name: name.slice(0, 60),
  })
  if (replay) params.set('replay', replay)
  return '/warehouse?' + params.toString()
}
export function firstPush(board: Board, state: Position, moves: string) {
  let player = state.player
  for (let i = 0; i < moves.length; i++) {
    const next = neighbor(board, player, moves[i] as keyof typeof opposite)
    if (state.boxes.includes(next))
      return {
        cell: next,
        direction: moves[i],
        approach: moves.slice(0, i + 1),
      }
    player = next
  }
}
