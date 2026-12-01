import type { Metadata } from 'next'
import { ScoreboardsRoom } from '@/components/scoreboards-room'
import { roomFilters, type RoomParams } from '@/lib/scoreboards'
import { getRecords } from '@/lib/server/scoreboards'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Arcade scoreboards — Cursor Café',
  description:
    'Browse public cabinet records, weekly standings, medal tables and head-to-head scores.',
}
export default async function ScoreboardsPage({
  searchParams,
}: {
  searchParams: Promise<RoomParams>
}) {
  const now = new Date()
  const filters = roomFilters(await searchParams, now)
  const data = await getRecords(filters, now)
  return <ScoreboardsRoom f={filters} data={data} now={now} />
}
