'use client'
import { useSyncExternalStore } from 'react'
import {
  moveSchema,
  play,
  projectRun,
  runSchema,
  type Move,
  type WordRun,
} from '@/lib/wordplay'

const PREFIX = 'cafe:wordplay:v1:'
const SIGNAL = 'cafe:wordplay-change'
type Snapshot = {
  runs: WordRun[]
  moves: Move[]
  loaded: boolean
  temporary: boolean
}
const empty: Snapshot = { runs: [], moves: [], loaded: false, temporary: false }
let cached = empty
const temporary = new Map<string, string>()
const listeners = new Set<() => void>()
// Each accepted position has one durable winner, even across renderer processes
// whose localStorage snapshots have not caught up with one another.
let opened: Promise<IDBDatabase | null> | undefined
function journal() {
  if (!opened) {
    opened = new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('cafe-wordplay-journal', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('positions')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => resolve(open.result)
    }).catch(() => null)
  }
  return opened
}

async function recoverMoves() {
  const db = await journal()
  if (!db) return
  const moves = await new Promise<unknown[]>((resolve, reject) => {
    const get = db.transaction('positions').objectStore('positions').getAll()
    get.onsuccess = () => resolve(get.result)
    get.onerror = () => reject(get.error)
  })
  const snapshot = read()
  const runs = new Set(snapshot.runs.map((run) => run.id))
  const known = new Set(snapshot.moves.map((move) => move.id))
  let recovered = false
  for (const row of moves) {
    const parsed = moveSchema.safeParse(row)
    if (
      parsed.success &&
      runs.has(parsed.data.run) &&
      !known.has(parsed.data.id)
    ) {
      storeItem('move:' + parsed.data.id, parsed.data)
      recovered = true
    }
  }
  if (recovered) changed()
}

function reserve(db: IDBDatabase, move: Move, revision: number) {
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('positions', 'readwrite')
    const insert = transaction
      .objectStore('positions')
      .add(move, [move.run, revision])
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(insert.error ?? transaction.error)
  })
}

function read(): Snapshot {
  const items = new Map(temporary)
  let unavailable = false
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(PREFIX)) {
        const value = localStorage.getItem(key)
        if (value) items.set(key, value)
      }
    }
  } catch {
    unavailable = true
  }
  const runs: WordRun[] = [],
    moves: Move[] = []
  for (const [key, raw] of items) {
    try {
      const value: unknown = JSON.parse(raw)
      if (key.startsWith(PREFIX + 'run:')) {
        const parsed = runSchema.safeParse(value)
        if (parsed.success && key === PREFIX + 'run:' + parsed.data.id)
          runs.push(parsed.data)
      } else {
        const parsed = moveSchema.safeParse(value)
        if (parsed.success && key === PREFIX + 'move:' + parsed.data.id)
          moves.push(parsed.data)
      }
    } catch {
      /* Ignore one malformed record independently of the rest of the arcade. */
    }
  }
  runs.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
  return {
    runs,
    moves,
    loaded: true,
    temporary: unavailable || temporary.size > 0,
  }
}
function changed() {
  cached = read()
  for (const listener of listeners) listener()
}
function external(e: StorageEvent) {
  if (!e.key || e.key.startsWith(PREFIX)) changed()
}
function subscribe(listener: () => void) {
  if (!listeners.size) {
    cached = read()
    void recoverMoves().catch(() => {
      /* Existing local records remain available. */
    })
    window.addEventListener('storage', external)
    window.addEventListener(SIGNAL, changed)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      window.removeEventListener('storage', external)
      window.removeEventListener(SIGNAL, changed)
    }
  }
}
export function useWordplay() {
  return useSyncExternalStore(
    subscribe,
    () => cached,
    () => empty,
  )
}
function storeItem(key: string, data: unknown) {
  const raw = JSON.stringify(data)
  try {
    localStorage.setItem(PREFIX + key, raw)
  } catch {
    temporary.set(PREFIX + key, raw)
  }
}
function save(key: string, data: unknown) {
  storeItem(key, data)
  window.dispatchEvent(new Event(SIGNAL))
}
export function beginRun(input: Omit<WordRun, 'id' | 'at'>) {
  const run = runSchema.parse({
    ...input,
    id: crypto.randomUUID(),
    at: Date.now(),
  })
  save('run:' + run.id, run)
  return run.id
}
export async function addMove(
  id: string,
  stage: number,
  revision: number,
  input: string,
) {
  const stale =
    'Another tab already played this turn. Review the current board.'
  const commit = async () => {
    const snapshot = read(),
      run = snapshot.runs.find((r) => r.id === id)
    if (!run) throw new Error('This run is unavailable on this device.')
    const state = projectRun(run, snapshot.moves)
    if (state.status !== 'playing' || state.stage !== stage)
      throw new Error(
        'This board has already finished. Open the current stage.',
      )
    if (state.history.length !== revision) throw new Error(stale)
    const next = play(run.puzzles[stage], state.boards[stage], input)
    if (next.error) throw new Error(next.error)
    const at = Math.max(
      Date.now(),
      (state.history.at(-1)?.move.at ?? run.at) + 1,
    )
    const move = moveSchema.parse({
      id: crypto.randomUUID(),
      run: id,
      stage,
      at,
      input,
    })
    const db = await journal()
    if (!db) {
      // Without transactional storage this tab keeps its own temporary moves.
      temporary.set(PREFIX + 'move:' + move.id, JSON.stringify(move))
      changed()
      return
    }
    try {
      await reserve(db, move, revision)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'ConstraintError') {
        await recoverMoves()
        throw new Error(stale)
      }
      throw new Error(
        'Could not save this move. Try again when browser storage is available.',
      )
    }
    save('move:' + move.id, move)
  }
  if (navigator.locks) await navigator.locks.request(PREFIX + id, commit)
  else await commit()
}
