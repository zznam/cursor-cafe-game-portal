import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { Warehouse } from '@/components/warehouse/workshop'
import { requestTime } from '@/lib/server/request-time'
import { ROOMS, dailyRoom } from '@/lib/warehouse/rooms'
import {
  encodeBoard,
  parseBoard,
  simulate,
  solved,
} from '@/lib/warehouse/board'
import styles from '@/app/desk/desk.module.css'

export const metadata: Metadata = { title: 'Crate workshop — Cursor Café' }
type Params = Record<string, string | string[] | undefined>
export default async function WarehousePage({
  searchParams,
}: {
  searchParams: Promise<Params>
}) {
  const [params, now] = await Promise.all([searchParams, requestTime()])
  const today = new Date(now).toISOString().slice(0, 10)
  const fallback = ROOMS.find((room) => room.id === params.room) ?? ROOMS[0]
  let text = fallback.text,
    title = fallback.title,
    replay = '',
    date = '',
    error = ''
  try {
    if (typeof params.board === 'string') {
      text = encodeBoard(parseBoard(params.board.replaceAll('/', '\n')))
      title =
        typeof params.name === 'string'
          ? params.name.trim().slice(0, 60) || 'Shared room'
          : 'Shared room'
    } else if (typeof params.date === 'string') {
      const stamp = Date.parse(params.date + 'T00:00:00Z')
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(params.date) ||
        !Number.isFinite(stamp) ||
        new Date(stamp).toISOString().slice(0, 10) !== params.date ||
        params.date > today
      )
        throw new Error('Choose today or an earlier calendar date.')
      date = params.date
      text = dailyRoom(date)
      title = 'Dispatch · ' + date
    }
    if (typeof params.replay === 'string') {
      const board = parseBoard(text),
        run = simulate(board, params.replay)
      if (!run || !solved(board, run.state))
        throw new Error('This replay does not finish the shared room.')
      replay = params.replay
    }
  } catch (cause) {
    error =
      cause instanceof Error ? cause.message : 'This room could not be opened.'
  }
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <Link href="/desk" className={styles.back}>
          <ChevronLeft size={16} />
          Player desk
        </Link>
        <h1>Crate workshop</h1>
        <p>
          Push each crate onto a loading bay. Play a delivery route or design
          one of your own.
        </p>
      </header>
      {error ? (
        <section className={styles.panel}>
          <h2>Unable to open this room</h2>
          <p>{error}</p>
          <Link className={styles.smallLink} href="/warehouse">
            Open the workshop
          </Link>
        </section>
      ) : (
        <Warehouse
          key={text + '|' + title + '|' + replay}
          text={text}
          title={title}
          replay={replay}
          date={date}
          today={today}
        />
      )}
    </div>
  )
}
