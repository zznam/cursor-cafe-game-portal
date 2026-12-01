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
function save(key: string, data: unknown) {
  const raw = JSON.stringify(data)
  try {
    localStorage.setItem(PREFIX + key, raw)
  } catch {
    temporary.set(PREFIX + key, raw)
  }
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
export async function addMove(id: string, stage: number, input: string) {
  const commit = () => {
    const snapshot = read(),
      run = snapshot.runs.find((r) => r.id === id)
    if (!run) throw new Error('This run is unavailable on this device.')
    const state = projectRun(run, snapshot.moves)
    if (state.status !== 'playing' || state.stage !== stage)
      throw new Error(
        'This board has already finished. Open the current stage.',
      )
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
    save('move:' + move.id, move)
  }
  if (navigator.locks) await navigator.locks.request(PREFIX + id, commit)
  else commit()
}
