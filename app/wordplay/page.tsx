import type { Metadata } from 'next'
import { requestTime } from '@/lib/server/request-time'
import { WordplayArcade } from '@/components/wordplay-arcade'

export const metadata: Metadata = { title: 'Wordplay arcade · Cursor Café' }
export default async function WordplayPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>
}) {
  const [params, time] = await Promise.all([searchParams, requestTime()])
  const shared =
    params.from !== undefined || params.to !== undefined
      ? {
          from: typeof params.from === 'string' ? params.from : '',
          to: typeof params.to === 'string' ? params.to : '',
        }
      : undefined
  return (
    <WordplayArcade
      today={new Date(time).toISOString().slice(0, 10)}
      shared={shared}
    />
  )
}
