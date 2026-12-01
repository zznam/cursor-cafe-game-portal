// Browser-local, independently keyed entries let separate tabs edit different items.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { notifyStorageChange } from '@/hooks/use-browser-storage'
const NS = 'cafe:desk:v1:'
function subscribe(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener('cafe-storage', listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener('cafe-storage', listener)
  }
}

export function readDeskEntries(bucket: string): [string, string][] {
  const prefix = NS + bucket + ':'
  const entries: [string, string][] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(prefix))
        entries.push([
          key.slice(prefix.length),
          localStorage.getItem(key) ?? '',
        ])
    }
  } catch {
    return []
  }
  return entries.sort(([a], [b]) => a.localeCompare(b))
}
export function useDeskEntries(bucket: string): Map<string, string> {
  const data = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(readDeskEntries(bucket)),
    () => '[]',
  )
  return useMemo(() => new Map(JSON.parse(data) as [string, string][]), [data])
}
export function setDeskEntry(
  bucket: string,
  key: string,
  value: string | null,
) {
  const address = NS + bucket + ':' + key
  if (value === null) localStorage.removeItem(address)
  else localStorage.setItem(address, value)
  notifyStorageChange()
}
export function restoreDeskEntries(
  bucket: string,
  entries: [string, string][],
) {
  let added = 0
  try {
    for (const [key, value] of entries) {
      const address = NS + bucket + ':' + key
      if (localStorage.getItem(address) !== null) continue
      localStorage.setItem(address, value)
      added++
    }
  } finally {
    if (added) notifyStorageChange()
  }
  return added
}

/** Refresh dated tools after suspension, a day boundary, or activity in another tab. */
export function useDeskClock(initial: number) {
  const [time, setTime] = useState(initial)
  useEffect(() => {
    const tick = () => setTime(Date.now())
    const timer = window.setInterval(tick, 60_000)
    window.addEventListener('focus', tick)
    window.addEventListener('storage', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
      window.removeEventListener('storage', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return time
}
export function downloadDeskFile(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 15_000)
}
