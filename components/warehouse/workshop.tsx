'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useDeskEntries, setDeskEntry } from '@/lib/desk-storage'
import { ROOMS, roomCode, warehouseUrl } from '@/lib/warehouse/rooms'
import { parseBoard, simulate, solved } from '@/lib/warehouse/board'
import { WarehousePlayer } from './player'
import { WarehouseEditor } from './editor'
import css from '@/app/warehouse/warehouse.module.css'
import styles from '@/app/desk/desk.module.css'
const tabs = ['Play', 'Delivery routes', 'Build a room'] as const
export function Warehouse({
  text,
  title,
  replay,
  date,
  today,
}: {
  text: string
  title: string
  replay: string
  date: string
  today: string
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Play'),
    [day, setDay] = useState(date || today),
    [notice, setNotice] = useState('')
  const saved = useDeskEntries('crate-rooms'),
    records = useDeskEntries('crate-records')
  const wins = useMemo(() => {
    const rooms = new Map<string, string[]>()
    for (const key of records.keys()) {
      const i = key.lastIndexOf(':')
      if (i < 0) continue
      const code = key.slice(0, i),
        path = key.slice(i + 1)
      const paths = rooms.get(code) ?? []
      paths.push(path)
      rooms.set(code, paths)
    }
    return rooms
  }, [records])
  const library = useMemo(
    () =>
      [...saved].flatMap(([code, value]) => {
        try {
          const text = code.replaceAll('/', '\n'),
            board = parseBoard(text),
            entry = JSON.parse(value)
          if (
            typeof entry.name !== 'string' ||
            typeof entry.proof !== 'string' ||
            !entry.proof
          )
            return []
          const run = simulate(board, entry.proof)
          return run && solved(board, run.state)
            ? [{ code, text, title: entry.name }]
            : []
        } catch {
          return []
        }
      }),
    [saved],
  )
  return (
    <>
      <div
        className={styles.tabs}
        role="group"
        aria-label="Crate workshop tools"
      >
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Play' && (
        <WarehousePlayer
          text={text}
          title={title}
          replay={replay}
          winningPaths={wins.get(roomCode(text)) ?? []}
        />
      )}
      {tab === 'Build a room' && <WarehouseEditor text={text} name={title} />}
      {tab === 'Delivery routes' && (
        <section className={styles.panel}>
          <h2>Delivery routes</h2>
          <p>
            Six deliveries, from a single crate to the morning rush. Choose any
            room.
          </p>
          <div className={css.choices}>
            {ROOMS.map((room) => (
              <Link
                key={room.id}
                className={css.choice}
                href={'/warehouse?room=' + room.id}
                onClick={() => setTab('Play')}
              >
                <strong>{room.title}</strong>
                <small>
                  {wins.has(roomCode(room.text))
                    ? 'Delivered'
                    : 'Open delivery'}
                </small>
              </Link>
            ))}
          </div>
          <div className={css.section}>
            <h3>Dated dispatch</h3>
            <p>Each UTC date generates its own solvable warehouse.</p>
            <div className={css.toolbar}>
              <label>
                Dispatch date{' '}
                <input
                  className={css.entry}
                  type="date"
                  value={day}
                  max={today}
                  onChange={(e) => setDay(e.target.value)}
                />
              </label>
              {day && day <= today && (
                <Link
                  className={styles.smallLink}
                  href={'/warehouse?date=' + day}
                  onClick={() => setTab('Play')}
                >
                  Open dispatch
                </Link>
              )}
            </div>
          </div>
          <div className={css.section}>
            <h3>Your verified rooms</h3>
            {!library.length && (
              <p>Verify a blueprint in the editor and save it here.</p>
            )}
            {library.map((room) => (
              <div key={room.code} className={css.toolbar}>
                <Link
                  className={styles.smallLink}
                  href={warehouseUrl(room.text, room.title)}
                  onClick={() => setTab('Play')}
                >
                  {room.title}
                </Link>
                <button
                  className={styles.button}
                  aria-label={'Remove ' + room.title + ' from workshop'}
                  onClick={() => {
                    try {
                      setDeskEntry('crate-rooms', room.code, null)
                      setNotice('Room removed from your workshop.')
                    } catch {
                      setNotice('Could not update this browser’s storage.')
                    }
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
            <p role="status">{notice}</p>
          </div>
        </section>
      )}
    </>
  )
}
