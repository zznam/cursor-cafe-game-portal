'use client'

import { useSyncExternalStore } from 'react'
import {
  emptyLibrary,
  shelfSchema,
  sessionSchema,
  type Library,
} from './collections'

const key = 'cafe:v1:collections'
type Snapshot = { library: Library; ready: boolean; temporary: boolean }
const server: Snapshot = {
  library: emptyLibrary,
  ready: false,
  temporary: false,
}
let snapshot = server
const listeners = new Set<() => void>()

function readLibrary(): Library {
  const raw = localStorage.getItem(key)
  if (!raw) return emptyLibrary
  const value: unknown = JSON.parse(raw)
  if (
    !value ||
    typeof value !== 'object' ||
    !('version' in value) ||
    value.version !== 1
  ) {
    throw new Error('Unrecognized collection storage')
  }
  function valid<T>(
    records: unknown,
    validate: (row: unknown) => { success: boolean; data?: T },
  ) {
    if (!Array.isArray(records)) return []
    return records.flatMap((row) => {
      const parsed = validate(row)
      return parsed.success && parsed.data ? [parsed.data] : []
    })
  }
  return {
    shelves: valid('shelves' in value ? value.shelves : [], (row) =>
      shelfSchema.safeParse(row),
    ),
    sessions: valid('sessions' in value ? value.sessions : [], (row) =>
      sessionSchema.safeParse(row),
    ),
  }
}
function emit(next: Snapshot) {
  snapshot = next
  for (const listener of listeners) listener()
}
function refresh() {
  if (snapshot.temporary) return
  try {
    emit({ library: readLibrary(), ready: true, temporary: false })
  } catch {
    emit({ library: snapshot.library, ready: true, temporary: true })
  }
}
function onStorage(event: StorageEvent) {
  if (!event.key || event.key === key) refresh()
}
function subscribe(listener: () => void) {
  if (!listeners.size) {
    window.addEventListener('storage', onStorage)
    refresh()
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) window.removeEventListener('storage', onStorage)
  }
}
export function useCollections() {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => server,
  )
}

export async function editLibrary(edit: (library: Library) => Library) {
  function update() {
    let temporary = snapshot.temporary
    let current = snapshot.library
    if (!temporary) {
      try {
        current = readLibrary()
      } catch {
        temporary = true
      }
    }
    const next = edit(current)
    if (!temporary) {
      try {
        localStorage.setItem(key, JSON.stringify({ version: 1, ...next }))
      } catch {
        temporary = true
      }
    }
    emit({ library: next, ready: true, temporary })
  }
  if (navigator.locks) await navigator.locks.request(key, update)
  else update()
}
