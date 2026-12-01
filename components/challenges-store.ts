'use client'
import { useMemo, useSyncExternalStore } from 'react'
import { z } from 'zod'
import { runSchema, type Run } from '@/lib/challenges'

const PREFIX = 'cafe:studio:v1:'
const SIGNAL = 'cafe:studio-change'
const closed = z.object({ id: z.uuid(), at: z.number().int().nonnegative() })
let cached = ''
const listeners = new Set<() => void>()
function changed() {
  cached = readStorage()
  for (const notify of listeners) notify()
}
function onStorage(event: StorageEvent) {
  if (!event.key || event.key.startsWith(PREFIX)) changed()
}
function listen(update: () => void) {
  if (!listeners.size) {
    window.addEventListener('storage', onStorage)
    window.addEventListener(SIGNAL, changed)
    cached = readStorage()
  }
  listeners.add(update)
  return () => {
    listeners.delete(update)
    if (!listeners.size) {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(SIGNAL, changed)
    }
  }
}
function readStorage() {
  const values: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(PREFIX))
        values.push(
          JSON.stringify([key.slice(PREFIX.length), localStorage.getItem(key)]),
        )
    }
  } catch {
    return 'unavailable'
  }
  return JSON.stringify(values.sort())
}
export function parseStudioSnapshot(value: string) {
  const runs: Run[] = [],
    stops = new Map<string, number>()
  if (value && value !== 'unavailable') {
    for (const row of JSON.parse(value) as string[]) {
      try {
        const [key, raw] = JSON.parse(row) as [string, string]
        const data: unknown = JSON.parse(raw)
        if (key.startsWith('run:')) {
          const run = runSchema.parse(data)
          if (key === 'run:' + run.id) runs.push(run)
        } else if (key.startsWith('stop:')) {
          const stop = closed.parse(data)
          stops.set(stop.id, Math.min(stops.get(stop.id) ?? Infinity, stop.at))
        }
      } catch {
        /* Isolate malformed or newer records from the remaining library. */
      }
    }
  }
  runs.sort((a, b) => b.started - a.started || a.id.localeCompare(b.id))
  return {
    runs,
    stops,
    available: value !== 'unavailable',
    loaded: value !== '',
  }
}
const serverState = () => ''
export function useChallengeRuns() {
  const value = useSyncExternalStore(listen, () => cached, serverState)
  return useMemo(() => parseStudioSnapshot(value), [value])
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    throw new Error(
      'This browser could not save the run. Free storage or allow local storage and try again.',
    )
  }
  window.dispatchEvent(new Event(SIGNAL))
}
export function storeRun(run: Run) {
  write('run:' + run.id, runSchema.parse(run))
}
export function retireRun(id: string) {
  write('stop:' + crypto.randomUUID(), { id, at: Date.now() })
}
