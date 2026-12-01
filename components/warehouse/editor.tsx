'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  useBrowserStorage,
  notifyStorageChange,
} from '@/hooks/use-browser-storage'
import { setDeskEntry } from '@/lib/desk-storage'
import {
  encodeBoard,
  parseBoard,
  simulate,
  solved,
  transform,
} from '@/lib/warehouse/board'
import { roomCode, warehouseUrl } from '@/lib/warehouse/rooms'
import { solve } from '@/lib/warehouse/solver'
import { RoomShare } from './player'
import { Tiles, tileNames } from './tiles'
import css from '@/app/warehouse/warehouse.module.css'
import styles from '@/app/desk/desk.module.css'

const DRAFT = 'cafe:warehouse:blueprint:v1'
type Draft = { text: string; name: string }
function draftValue(raw: string, room: Draft): Draft {
  try {
    const d = JSON.parse(raw)
    if (
      typeof d?.name === 'string' &&
      typeof d?.text === 'string' &&
      d.text.length <= 150
    )
      return { text: d.text, name: d.name.slice(0, 60) }
  } catch {}
  return room
}
function paint(text: string, cell: number, brush: string) {
  let tiles = text.split('\n').join('').split('')
  const width = text.split('\n')[0].length
  if (brush === '@')
    tiles = tiles.map((t) => (t === '@' ? '-' : t === '+' ? '.' : t))
  const bay = '.*+'.includes(tiles[cell])
  tiles[cell] =
    brush === '@' && bay
      ? '+'
      : brush === '$' && bay
        ? '*'
        : brush === '.' && tiles[cell] === '$'
          ? '*'
          : brush === '.' && tiles[cell] === '@'
            ? '+'
            : brush
  return tiles.map((t, i) => (i && i % width === 0 ? '\n' : '') + t).join('')
}
export function WarehouseEditor({
  text,
  name,
}: {
  text: string
  name: string
}) {
  const raw = useBrowserStorage(DRAFT),
    [fallback, setFallback] = useState<string | null>(null)
  const draft = draftValue(fallback ?? raw, { text, name: name + ' remix' })
  const [brush, setBrush] = useState('#'),
    [status, setStatus] = useState(''),
    [busy, setBusy] = useState(false)
  const [certificate, setCertificate] = useState<{
    text: string
    path: string
  }>()
  const [size, setSize] = useState(7),
    [saved, setSaved] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  function update(next: Draft) {
    pending.current?.abort()
    setBusy(false)
    setCertificate(undefined)
    setStatus('')
    setSaved('')
    const data = JSON.stringify(next)
    try {
      localStorage.setItem(DRAFT, data)
      notifyStorageChange()
      setFallback(null)
    } catch {
      setFallback(data)
      setStatus('Draft is available in this tab only.')
    }
  }
  async function certify() {
    pending.current?.abort()
    setCertificate(undefined)
    setSaved('')
    setStatus('')
    const controller = new AbortController()
    pending.current = controller
    try {
      if (!draft.name.trim()) throw new Error('Name your room first.')
      const board = parseBoard(draft.text)
      if (solved(board, board.start))
        throw new Error('Move at least one crate off its bay before testing.')
      setBusy(true)
      const proof = await solve(board, board.start, controller.signal)
      if (controller.signal.aborted || !proof) return
      if (proof.status !== 'solved')
        throw new Error(
          proof.status === 'limit'
            ? 'Search limit reached. Simplify the room and test again.'
            : 'No solution exists. Check for trapped crates or inaccessible bays.',
        )
      setCertificate({ text: draft.text, path: proof.moves })
      setStatus('Verified solution · ' + proof.pushes + ' pushes.')
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Could not verify the room.')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  const rows = draft.text.split('\n')
  const paintable =
    rows.length >= 4 &&
    rows.length <= 10 &&
    rows.every(
      (row) => row.length === rows[0].length && !/[^#@$*+. -]/.test(row),
    ) &&
    rows[0].length >= 4 &&
    rows[0].length <= 10
  const verified = certificate?.text === draft.text ? certificate : undefined
  function publish() {
    if (!verified) return
    const board = parseBoard(draft.text),
      run = simulate(board, verified.path)
    if (!run || !solved(board, run.state)) return
    try {
      setDeskEntry(
        'crate-rooms',
        roomCode(draft.text),
        JSON.stringify({ name: draft.name.trim(), proof: verified.path }),
      )
      setSaved(warehouseUrl(draft.text, draft.name))
      setStatus('Room saved to your workshop.')
    } catch {
      setStatus('Storage is unavailable. Use the share link to keep this room.')
    }
  }
  return (
    <section className={styles.panel}>
      <h2>Blueprint editor</h2>
      <div className={css.layout}>
        <div>
          <label className={css.full}>
            Room name
            <input
              className={css.entry}
              maxLength={60}
              value={draft.name}
              onChange={(e) => update({ ...draft, name: e.target.value })}
            />
          </label>
          <div className={css.toolbar}>
            <label>
              Paint tile{' '}
              <select
                className={css.entry}
                value={brush}
                onChange={(e) => setBrush(e.target.value)}
              >
                {['#', '-', '.', '$', '@', '*'].map((t) => (
                  <option key={t} value={t}>
                    {tileNames[t]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {paintable && (
            <Tiles
              rows={rows}
              label="Paint blueprint"
              editor
              onPick={(cell) =>
                update({ ...draft, text: paint(draft.text, cell, brush) })
              }
            />
          )}
          <div className={css.toolbar}>
            <button
              disabled={!paintable}
              className={styles.button}
              onClick={() =>
                update({ ...draft, text: transform(draft.text, 'rotate') })
              }
            >
              Rotate blueprint
            </button>
            <button
              className={styles.button}
              disabled={!paintable}
              onClick={() =>
                update({ ...draft, text: transform(draft.text, 'mirror') })
              }
            >
              Mirror blueprint
            </button>
          </div>
        </div>
        <div>
          <label className={css.full}>
            Board notation
            <textarea
              className={css.entry}
              rows={8}
              spellCheck={false}
              maxLength={150}
              value={draft.text}
              onChange={(e) =>
                update({ ...draft, text: e.target.value.replaceAll('\r', '') })
              }
            />
          </label>
          <p className={styles.detail}>
            Use # for a wall, - for floor, . for a bay, $ for a crate and @ for
            the porter. A delivered crate is * and a porter on a bay is +.
          </p>
          <div className={css.toolbar}>
            <label>
              Blank room size{' '}
              <select
                className={css.entry}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
              >
                {[5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} × {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              className={styles.button}
              onClick={() => {
                const rows = Array.from({ length: size }, (_, i) =>
                  i === 0 || i === size - 1
                    ? '#'.repeat(size)
                    : '#' + '-'.repeat(size - 2) + '#',
                )
                update({ name: 'New delivery', text: rows.join('\n') })
              }}
            >
              Start blank draft
            </button>
            <button
              className={styles.button}
              onClick={() =>
                update({
                  name: name + ' remix',
                  text: encodeBoard(parseBoard(text)),
                })
              }
            >
              Remix current room
            </button>
          </div>
          <button
            className={styles.button}
            disabled={busy}
            onClick={() => void certify()}
          >
            {busy ? 'Checking solution…' : 'Verify blueprint'}
          </button>
          <p role="status">{status}</p>
          {verified && (
            <div className={css.section}>
              <button className={styles.button} onClick={publish}>
                Save verified room
              </button>{' '}
              <Link
                className={styles.smallLink}
                href={warehouseUrl(draft.text, draft.name)}
              >
                Playtest room
              </Link>
              <RoomShare
                path={warehouseUrl(draft.text, draft.name)}
                label="Share blueprint"
              />
            </div>
          )}
          {saved && (
            <Link className={styles.smallLink} href={saved}>
              Open saved room
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
