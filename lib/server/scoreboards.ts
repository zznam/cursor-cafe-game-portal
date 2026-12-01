import 'server-only'
import { query } from './database'
import { dataset, readRecords, type RoomData } from '../scoreboards-queries'
import type { RoomFilters } from '../scoreboards'

export async function getRecords(
  filters: RoomFilters,
  now: Date,
): Promise<RoomData> {
  const kind = dataset(filters)
  const result = await readRecords(
    (text, values) => query(text, values, { readOnly: true }),
    kind,
    filters,
    now,
  )
  return { kind, result } as RoomData
}
