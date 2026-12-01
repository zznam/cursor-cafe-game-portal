import { z } from 'zod'
import { dailyChallenge } from './daily'
import { activitySchema, type Activity } from './passport'

export const noteSchema = z.object({
  run: z.string().min(1).max(100),
  text: z.string().trim().min(1).max(1000),
})
export type RoundNote = z.infer<typeof noteSchema>
const archiveSchema = z.object({
  format: z.literal('cursor-cafe-journal'),
  version: z.literal(1),
  activities: z.array(z.unknown()).max(25000),
  notes: z.array(z.unknown()).max(12500),
})
export interface JournalArchive {
  format: 'cursor-cafe-journal'
  version: 1
  activities: Activity[]
  notes: RoundNote[]
}
export function makeArchive(
  activities: Activity[],
  notes: RoundNote[],
): JournalArchive {
  return { format: 'cursor-cafe-journal', version: 1, activities, notes }
}

export function previewArchive(
  raw: string,
  existing: Activity[],
  notes: RoundNote[],
) {
  if (raw.length > 8_000_000)
    throw new Error('Choose a journal file under 8 MB.')
  let archive: z.infer<typeof archiveSchema>
  try {
    archive = archiveSchema.parse(JSON.parse(raw))
  } catch {
    throw new Error('Choose a version 1 Cursor Café journal JSON file.')
  }
  const ids = new Set(existing.map((a) => a.id))
  const slots = new Set(existing.map((a) => a.run + ':' + a.kind))
  const starts = new Map(
    existing.filter((a) => a.kind === 'start').map((a) => [a.run, a]),
  )
  const conflictingRuns = new Set<string>()
  const accepted: Activity[] = []
  const acceptedNotes: RoundNote[] = []
  const noteRuns = new Set(notes.map((n) => n.run))
  let skipped = 0
  const validActivities: Activity[] = []
  for (const candidate of archive.activities) {
    const parsed = activitySchema.safeParse(candidate)
    if (!parsed.success || !parsed.data.run) {
      skipped++
      continue
    }
    const event = parsed.data
    if (event.daily) {
      try {
        if (
          dailyChallenge(event.daily.date, new Date(event.at)).slug !==
          event.slug
        ) {
          skipped++
          continue
        }
      } catch {
        skipped++
        continue
      }
    }
    validActivities.push(event)
  }
  for (const kind of ['start', 'result'] as const) {
    for (const event of validActivities) {
      if (event.kind !== kind) continue
      const start = starts.get(event.run)
      const slot = event.run + ':' + kind
      if (
        kind === 'start' &&
        start &&
        (start.slug !== event.slug ||
          Date.parse(start.at) !== Date.parse(event.at) ||
          start.daily?.date !== event.daily?.date ||
          start.daily?.practice !== event.daily?.practice)
      ) {
        conflictingRuns.add(event.run)
      }
      // Archives restore only passport-generated event keys and valid run pairs.
      if (
        conflictingRuns.has(event.run) ||
        event.id !== slot ||
        ids.has(event.id) ||
        slots.has(slot) ||
        event.slug in Object.prototype ||
        (kind === 'result' &&
          (!event.result ||
            start?.slug !== event.slug ||
            Date.parse(event.at) < Date.parse(start.at)))
      ) {
        skipped++
        continue
      }
      accepted.push(event)
      ids.add(event.id)
      slots.add(slot)
      if (kind === 'start') starts.set(event.run, event)
    }
  }
  for (const candidate of archive.notes) {
    const parsed = noteSchema.safeParse(candidate)
    if (!parsed.success) {
      skipped++
      continue
    }
    const note = parsed.data
    if (
      conflictingRuns.has(note.run) ||
      noteRuns.has(note.run) ||
      !starts.has(note.run)
    ) {
      skipped++
      continue
    }
    noteRuns.add(note.run)
    acceptedNotes.push(note)
  }
  return { activities: accepted, notes: acceptedNotes, skipped }
}
