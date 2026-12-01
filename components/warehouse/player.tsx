'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import {
  useBrowserStorage,
  notifyStorageChange,
} from '@/hooks/use-browser-storage'
import { setDeskEntry } from '@/lib/desk-storage'
import {
  deadSquares,
  encodeBoard,
  parseBoard,
  simulate,
  solved,
  walkable,
  type Direction,
} from '@/lib/warehouse/board'
import {
  appendMoves,
  readTrack,
  recordStats,
  type Track,
} from '@/lib/warehouse/history'
import { firstPush, roomCode, warehouseUrl } from '@/lib/warehouse/rooms'
import { solve, type Solution } from '@/lib/warehouse/solver'
import { Tiles, coord } from './tiles'
import { ShareResult } from '@/components/share-result'
import styles from '@/app/desk/desk.module.css'
import css from '@/app/warehouse/warehouse.module.css'

function count(n: number, unit: 'move' | 'push') {
  return n + ' ' + unit + (n === 1 ? '' : unit === 'push' ? 'es' : 's')
}
const keys: Record<string, Direction> = {
  ArrowUp: 'U',
  ArrowDown: 'D',
  ArrowLeft: 'L',
  ArrowRight: 'R',
  w: 'U',
  a: 'L',
  s: 'D',
  d: 'R',
}
const pad = [
  ['U', 'Up', ArrowUp],
  ['L', 'Left', ArrowLeft],
  ['D', 'Down', ArrowDown],
  ['R', 'Right', ArrowRight],
] as const

export function RoomShare({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState('')
  return (
    <div className={css.toolbar}>
      <button
        className={styles.button}
        onClick={() => setUrl(new URL(path, window.location.origin).href)}
      >
        {label}
      </button>
      {url && (
        <>
          <label className={css.full}>
            Shareable link
            <input
              className={css.entry}
              value={url}
              readOnly
              onFocus={(e) => e.target.select()}
            />
          </label>
          <ShareResult text={url} label="Copy or share link" />
        </>
      )}
    </div>
  )
}

export function WarehousePlayer({
  text,
  title,
  winningPaths,
  replay,
}: {
  text: string
  title: string
  winningPaths: string[]
  replay: string
}) {
  const board = useMemo(() => parseBoard(text), [text])
  const code = roomCode(text),
    storageKey = 'cafe:warehouse:track:v1:' + code
  const stored = useBrowserStorage(storageKey)
  const [temporary, setTemporary] = useState<string | null>(null)
  const track = useMemo(
    () => readTrack(board, temporary ?? stored),
    [board, stored, temporary],
  )
  const moves = track.line.slice(0, track.cursor)
  const run = useMemo(() => simulate(board, moves)!, [board, moves])
  const done = solved(board, run.state)
  const records = useMemo(
    () => recordStats(board, winningPaths),
    [board, winningPaths],
  )
  const dead = useMemo(() => deadSquares(board), [board])
  const stranded = run.state.boxes.filter((cell) => dead.has(cell))
  const [marked, setMarked] = useState(false),
    [selected, setSelected] = useState(-1),
    [destination, setDestination] = useState(-1)
  const [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false)
  const [advice, setAdvice] = useState<{
    at: string
    result: Solution
    delivery: boolean
  }>()
  const controller = useRef<AbortController | null>(null)
  const [watch, setWatch] = useState(replay),
    [frame, setFrame] = useState(0),
    [ghost, setGhost] = useState(false)
  const best = records.efficient?.moves
  const ghostRun =
    ghost && best ? simulate(board, best.slice(0, track.cursor)) : undefined
  useEffect(() => () => controller.current?.abort(), [])
  function save(next: Track) {
    controller.current?.abort()
    setBusy(false)
    setAdvice(undefined)
    setSelected(-1)
    const raw = JSON.stringify(next)
    const line = next.line.slice(0, next.cursor)
    setNotice('')
    try {
      localStorage.setItem(storageKey, raw)
      setTemporary(null)
      notifyStorageChange()
      if (line && solved(board, simulate(board, line)!.state))
        setDeskEntry('crate-records', code + ':' + line, '1')
    } catch {
      setTemporary(raw)
      setNotice('Storage is unavailable. This attempt is playable in this tab.')
    }
  }
  function advance(extra: string) {
    const next = appendMoves(board, track, extra)
    if (next) save(next)
    else setNotice('That move is blocked or the route has reached its limit.')
  }
  async function analyze(delivery?: { box: number; to: number }) {
    controller.current?.abort()
    const task = new AbortController()
    controller.current = task
    setBusy(true)
    setNotice('')
    setAdvice(undefined)
    const result = await solve(board, run.state, task.signal, delivery)
    if (task.signal.aborted || !result) return
    setAdvice({ at: moves, result, delivery: Boolean(delivery) })
    setBusy(false)
  }
  function resetPlan() {
    controller.current?.abort()
    setBusy(false)
    setAdvice(undefined)
  }
  function chooseCrate(cell: number) {
    resetPlan()
    setSelected(cell)
    setDestination(-1)
  }
  function boardClick(cell: number) {
    if (done) return
    if (run.state.boxes.includes(cell)) {
      chooseCrate(selected === cell ? -1 : cell)
      setNotice(
        selected === cell
          ? 'Crate selection cleared.'
          : 'Choose a destination for that crate.',
      )
      return
    }
    if (selected >= 0 && run.state.boxes.includes(selected)) {
      setDestination(cell)
      void analyze({ box: run.state.boxes.indexOf(selected), to: cell })
      return
    }
    const route = walkable(board, run.state).get(cell)
    if (route) advance(route)
    else setNotice('Choose a reachable floor tile or select a crate.')
  }
  const answer = advice?.at === moves ? advice.result : undefined
  const hint =
    answer?.status === 'solved'
      ? firstPush(board, run.state, answer.moves)
      : undefined
  const playback = watch ? simulate(board, watch.slice(0, frame)) : undefined
  function showReplay(path: string) {
    setWatch(path)
    setFrame(0)
  }
  return (
    <section className={styles.panel}>
      <h2>{title}</h2>
      <div className={css.layout}>
        <div>
          <p className={css.metric}>
            {count(run.pushes, 'push')} · {count(track.cursor, 'move')} ·{' '}
            {run.state.boxes.filter((i) => board.goals.has(i)).length}/
            {board.goals.size} delivered
          </p>
          <Tiles
            rows={encodeBoard(board, run.state).split('\n')}
            label="Warehouse floor"
            selected={selected}
            dead={marked ? dead : undefined}
            ghost={ghostRun?.state.player}
            onPick={boardClick}
            onKey={(event) => {
              const direction = keys[event.key]
              if (
                direction &&
                !event.altKey &&
                !event.metaKey &&
                !event.ctrlKey
              ) {
                event.preventDefault()
                if (!done) advance(direction)
              }
            }}
          />
          <div className={css.pad} aria-label="Move the porter">
            {pad.map(([d, name, Icon]) => (
              <button
                key={d}
                disabled={done}
                aria-label={'Move ' + name.toLowerCase()}
                onClick={() => advance(d)}
              >
                <Icon size={19} />
              </button>
            ))}
          </div>
          <p className={styles.detail}>
            Focus the floor to use arrow keys or WASD. Tap a floor tile to walk
            there. Select a crate, then a tile, to plan its delivery.
          </p>
          <p role="status">{notice}</p>
          {temporary !== null && (
            <p className={styles.detail}>
              This attempt is stored only for this visit.
            </p>
          )}
        </div>
        <div>
          <h3 className={styles.sectionTitle}>
            {done ? 'Delivery complete' : 'Route controls'}
          </h3>
          {done && (
            <p>
              You finished in {count(run.pushes, 'push')} and{' '}
              {count(track.cursor, 'move')}.
            </p>
          )}
          <div className={css.toolbar}>
            <button
              className={styles.button}
              disabled={!track.cursor}
              onClick={() => save({ ...track, cursor: track.cursor - 1 })}
            >
              Undo move
            </button>
            <button
              className={styles.button}
              disabled={track.cursor === track.line.length}
              onClick={() => save({ ...track, cursor: track.cursor + 1 })}
            >
              Redo move
            </button>
            <button
              className={styles.button}
              disabled={!track.line}
              onClick={() => save({ ...track, cursor: 0 })}
            >
              Rewind to start
            </button>
          </div>
          <div className={css.toolbar}>
            <button
              className={styles.button}
              onClick={() => {
                save({ ...track, checkpoint: moves })
                setNotice(
                  'Checkpoint set after ' + count(track.cursor, 'move') + '.',
                )
              }}
            >
              Set checkpoint
            </button>
            <button
              className={styles.button}
              disabled={track.checkpoint === undefined}
              onClick={() => {
                const line = track.checkpoint!
                save({ ...track, line, cursor: line.length })
                setNotice('Checkpoint restored.')
              }}
            >
              Restore checkpoint
            </button>
          </div>
          <div className={css.section}>
            <h3>Route assistance</h3>
            <div className={css.toolbar}>
              <button
                className={styles.button}
                aria-pressed={marked}
                onClick={() => setMarked(!marked)}
              >
                Mark dead squares
              </button>
              <button
                className={styles.button}
                disabled={done || busy}
                onClick={() => void analyze()}
              >
                Find minimum pushes
              </button>
            </div>
            {marked && (
              <p>
                {stranded.length
                  ? 'Stranded crate at ' +
                    stranded.map((c) => coord(c, board.width)).join(' and ') +
                    '. Undo to recover.'
                  : 'Crosses mark squares from which a crate cannot reach any bay.'}
              </p>
            )}
            <details className={css.section}>
              <summary>Plan a single-crate delivery</summary>
              <div className={css.toolbar}>
                <label>
                  Crate{' '}
                  <select
                    className={css.entry}
                    value={selected}
                    onChange={(e) => chooseCrate(Number(e.target.value))}
                  >
                    <option value={-1}>Choose a crate</option>
                    {run.state.boxes.map((cell) => (
                      <option key={cell} value={cell}>
                        {coord(cell, board.width)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Destination{' '}
                  <select
                    className={css.entry}
                    value={destination}
                    onChange={(e) => {
                      resetPlan()
                      setDestination(Number(e.target.value))
                    }}
                  >
                    <option value={-1}>Choose a tile</option>
                    {Array.from(
                      { length: board.width * board.height },
                      (_, c) => c,
                    )
                      .filter(
                        (cell) =>
                          !board.walls.has(cell) &&
                          !run.state.boxes.includes(cell),
                      )
                      .map((cell) => (
                        <option key={cell} value={cell}>
                          {coord(cell, board.width)}
                          {board.goals.has(cell) ? ' · bay' : ''}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className={styles.button}
                  disabled={
                    done ||
                    busy ||
                    !run.state.boxes.includes(selected) ||
                    destination < 0 ||
                    run.state.boxes.includes(destination)
                  }
                  onClick={() =>
                    void analyze({
                      box: run.state.boxes.indexOf(selected),
                      to: destination,
                    })
                  }
                >
                  Plan delivery
                </button>
              </div>
            </details>
            {busy && <p role="status">Searching legal pushes…</p>}
            {answer && (
              <p role="status">
                {answer.status === 'limit'
                  ? 'Search budget reached. Try a shorter position.'
                  : answer.status === 'impossible'
                    ? advice?.delivery
                      ? 'That crate cannot reach this tile while the other crates stay still.'
                      : 'This position cannot be solved. Undo or restore a checkpoint.'
                    : (advice?.delivery
                        ? 'Selected delivery'
                        : 'Minimum remaining') +
                      ' · ' +
                      count(answer.pushes, 'push')}
              </p>
            )}
            {hint && answer?.status === 'solved' && (
              <>
                <p>
                  Approach the crate at {coord(hint.cell, board.width)} and push{' '}
                  {pad.find(([d]) => d === hint.direction)?.[1].toLowerCase()}.
                </p>
                <button
                  className={styles.button}
                  onClick={() =>
                    advance(advice?.delivery ? answer.moves : hint.approach)
                  }
                >
                  {advice?.delivery
                    ? 'Deliver selected crate'
                    : 'Play the next push'}
                </button>
              </>
            )}
          </div>
          <div className={css.section}>
            <h3>Personal routes</h3>
            {records.efficient && records.shortest ? (
              <>
                <p>
                  Fewest pushes: {records.efficient.pushes}. Fewest moves:{' '}
                  {records.shortest.moves.length}.
                </p>
                <div className={css.toolbar}>
                  <button
                    className={styles.button}
                    onClick={() => showReplay(records.efficient!.moves)}
                  >
                    Watch push record
                  </button>
                  <button
                    className={styles.button}
                    onClick={() => showReplay(records.shortest!.moves)}
                  >
                    Watch move record
                  </button>
                  <button
                    className={styles.button}
                    aria-pressed={ghost}
                    onClick={() => setGhost(!ghost)}
                  >
                    Race push record
                  </button>
                </div>
                {ghostRun && (
                  <p>
                    The dashed ring shows your record at move{' '}
                    {Math.min(track.cursor, best!.length)}. You have used{' '}
                    {count(run.pushes, 'push')} against its {ghostRun.pushes}.
                  </p>
                )}
              </>
            ) : (
              <p>Finish this room to record a route.</p>
            )}
            {done && (
              <RoomShare
                path={warehouseUrl(text, title, moves)}
                label="Share solved replay"
              />
            )}
          </div>
        </div>
      </div>
      {playback && (
        <section className={css.section}>
          <h3>Replay viewer</h3>
          <p>
            Move {frame} of {watch.length} · {count(playback.pushes, 'push')}
          </p>
          <Tiles
            rows={encodeBoard(board, playback.state).split('\n')}
            label="Replay position"
          />
          <label className={css.full}>
            Replay move
            <input
              type="range"
              min="0"
              max={watch.length}
              value={frame}
              onChange={(e) => setFrame(Number(e.target.value))}
            />
          </label>
          <div className={css.toolbar}>
            <button
              className={styles.button}
              disabled={frame >= watch.length}
              onClick={() => setFrame(frame + 1)}
            >
              Next replay move
            </button>
            <button
              className={styles.button}
              disabled={frame >= watch.length}
              onClick={() => {
                const line = watch.slice(0, frame)
                save({ ...track, line, cursor: line.length })
                setWatch('')
                setNotice('Practice resumed from this replay position.')
              }}
            >
              Practice from this move
            </button>
          </div>
        </section>
      )}
    </section>
  )
}
