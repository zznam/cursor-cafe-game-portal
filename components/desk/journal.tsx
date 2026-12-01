'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { restoreActivities, usePassport } from '@/hooks/use-passport'
import {
  useDeskEntries,
  setDeskEntry,
  restoreDeskEntries,
  useDeskClock,
  downloadDeskFile,
} from '@/lib/desk-storage'
import {
  makeArchive,
  previewArchive,
  type RoundNote,
} from '@/lib/journal-archive'
import {
  defaultFilter,
  filterJournal,
  journalCsv,
  journalRounds,
  roundMode,
  utcDate,
  type JournalFilter,
  type JournalRound,
} from '@/lib/play-journal'
import {
  JournalCalendar,
  JournalDailies,
  JournalPerformance,
  JournalSessions,
  stamp,
} from './journal-analysis'
import type { Activity } from '@/lib/passport'
import styles from '@/app/desk/desk.module.css'

const tabs = [
  'Rounds',
  'Calendar',
  'Sittings',
  'Performance',
  'Daily practice',
  'Backup',
] as const
function NoteForm({
  round,
  initial,
  done,
}: {
  round: JournalRound
  initial: string
  done: (message: string) => void
}) {
  const [text, setText] = useState(initial)
  const [error, setError] = useState('')
  return (
    <form
      className={styles.note}
      onSubmit={(event) => {
        event.preventDefault()
        try {
          setDeskEntry('notes', round.run, text.trim() || null)
          done(text.trim() ? 'Round note saved.' : 'Round note removed.')
        } catch {
          setError(
            'This browser could not save your note. Your draft is still here.',
          )
        }
      }}
    >
      <label className={styles.field}>
        Note for {round.title}
        <textarea
          maxLength={1000}
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className={styles.controls}>
        <button className={styles.button}>Save note</button>
        <button
          type="button"
          className={styles.button}
          onClick={() => done('')}
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

function JournalBackup({
  activities,
  notes,
  report,
}: {
  activities: Activity[]
  notes: Map<string, string>
  report: (s: string) => void
}) {
  const [raw, setRaw] = useState('')
  const [fileName, setFileName] = useState('')
  const fileSelection = useRef(0)
  const [incoming, setIncoming] = useState<ReturnType<typeof previewArchive>>()
  const noteList = (): RoundNote[] =>
    [...notes].map(([run, text]) => ({ run, text }))
  return (
    <section className={styles.panel}>
      <h2>Move your journal</h2>
      <p className={styles.detail}>
        Export round history and notes to another browser. Review an import
        before adding missing records. Existing rounds and notes are kept.
      </p>
      <div className={styles.controls}>
        <button
          className={styles.button}
          onClick={() =>
            downloadDeskFile(
              JSON.stringify(makeArchive(activities, noteList())),
              'cursor-cafe-journal.json',
              'application/json',
            )
          }
        >
          Download journal backup
        </button>
        <label>
          Preview journal file
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const request = ++fileSelection.current
              const file = e.target.files?.[0]
              e.target.value = ''
              setRaw('')
              setIncoming(undefined)
              setFileName(file?.name ?? '')
              report('')
              if (!file) return
              try {
                if (file.size > 8_000_000)
                  throw new Error('Choose a journal file under 8 MB.')
                const value = await file.text()
                if (request !== fileSelection.current) return
                setIncoming(previewArchive(value, activities, noteList()))
                setRaw(value)
                report('Journal file is ready to review.')
              } catch (cause) {
                if (request === fileSelection.current)
                  report(
                    cause instanceof Error
                      ? cause.message
                      : 'Could not read this file.',
                  )
              }
            }}
          />
        </label>
      </div>
      {incoming && (
        <div>
          <h3>Preview of {fileName}</h3>
          <p>
            {incoming.activities.length} new activity records ·{' '}
            {incoming.notes.length} new notes · {incoming.skipped} existing or
            invalid entries skipped.
          </p>
          <button
            className={styles.button}
            disabled={!incoming.activities.length && !incoming.notes.length}
            onClick={() => {
              try {
                const merge = previewArchive(raw, activities, noteList())
                const added = restoreActivities(merge.activities)
                const addedNotes = restoreDeskEntries(
                  'notes',
                  merge.notes.map((note) => [note.run, note.text]),
                )
                setRaw('')
                setIncoming(undefined)
                report(
                  `Restored ${added} activity records and ${addedNotes} notes.`,
                )
              } catch {
                report(
                  'Storage could not finish the import. Free space, then retry to add missing records.',
                )
              }
            }}
          >
            Merge missing records
          </button>
        </div>
      )}
    </section>
  )
}

export function PlayJournal({ asOf }: { asOf: number }) {
  const passport = usePassport()
  const notes = useDeskEntries('notes')
  const rounds = journalRounds(passport.activities)
  const now = useDeskClock(asOf)
  const today = utcDate(now)
  const [tab, setTab] = useState<(typeof tabs)[number]>('Rounds')
  const [filter, setFilter] = useState(defaultFilter),
    [limit, setLimit] = useState(20)
  const [editing, setEditing] = useState(''),
    [notice, setNotice] = useState('')
  const visible = filterJournal(rounds, filter, now, notes).reverse()
  function change(patch: Partial<JournalFilter>) {
    setFilter((f) => ({ ...f, ...patch }))
    setLimit(20)
  }
  return (
    <>
      <div className={styles.tabs} role="group" aria-label="Journal tools">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t)
              setNotice('')
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {passport.unavailable && (
        <p className={styles.detail}>
          Persistent storage is unavailable. Export this session’s history
          before leaving.
        </p>
      )}
      <p className={styles.status} role="status">
        {notice}
      </p>
      {tab === 'Rounds' && (
        <section className={styles.panel}>
          <h2>Round explorer</h2>
          <div className={styles.controls}>
            <label>
              Round or note search
              <input
                value={filter.query}
                onChange={(e) => change({ query: e.target.value })}
                placeholder="Game, result, or note"
              />
            </label>
            <label>
              Time range
              <select
                value={filter.days}
                onChange={(e) =>
                  change({ days: Number(e.target.value), date: '' })
                }
              >
                {[7, 30, 90, 0].map((n) => (
                  <option key={n} value={n}>
                    {n ? `Last ${n} days` : 'All history'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mode
              <select
                value={filter.mode}
                onChange={(e) =>
                  change({ mode: e.target.value as JournalFilter['mode'] })
                }
              >
                {['all', 'arcade', 'daily', 'practice'].map((m) => (
                  <option key={m} value={m}>
                    {m === 'all' ? 'All modes' : m}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Outcome
              <select
                value={filter.outcome}
                onChange={(e) =>
                  change({
                    outcome: e.target.value as JournalFilter['outcome'],
                  })
                }
              >
                {['all', 'finished', 'unfinished'].map((m) => (
                  <option key={m} value={m}>
                    {m === 'all' ? 'All outcomes' : m}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.controls}>
            <strong>
              {visible.length} matching{' '}
              {visible.length === 1 ? 'round' : 'rounds'}
              {filter.date && ` on ${filter.date}`}
            </strong>
            <button
              className={styles.button}
              onClick={() => {
                setFilter(defaultFilter)
                setLimit(20)
              }}
            >
              Reset filters
            </button>
            <button
              className={styles.button}
              disabled={!visible.length}
              onClick={() =>
                downloadDeskFile(
                  journalCsv(visible, notes),
                  'cafe-rounds.csv',
                  'text/csv;charset=utf-8',
                )
              }
            >
              Export filtered CSV
            </button>
          </div>
          {!visible.length && (
            <p className={styles.empty}>
              {rounds.length
                ? 'No rounds match these filters.'
                : 'Play a game to record your first round.'}{' '}
              <Link className={styles.smallLink} href="/games">
                Browse games
              </Link>
            </p>
          )}
          <ol>
            {visible.slice(0, limit).map((r) => (
              <li key={r.run} className={styles.row}>
                <div>
                  <strong>{r.title}</strong>
                  <small>
                    {stamp(r.start)} · {roundMode(r)} ·{' '}
                    {r.result?.label ?? 'Unfinished'}
                  </small>
                  {notes.has(r.run) && <p>{notes.get(r.run)}</p>}
                </div>
                <Link
                  className={styles.smallLink}
                  href={
                    r.daily ? `/daily?date=${r.daily.date}` : `/games/${r.slug}`
                  }
                >
                  {r.daily ? 'Replay daily' : 'Play again'}
                </Link>
                <button
                  className={styles.button}
                  onClick={() => setEditing(r.run)}
                >
                  {notes.has(r.run) ? 'Edit note' : 'Add note'}
                </button>
                {editing === r.run && (
                  <NoteForm
                    round={r}
                    initial={notes.get(r.run) ?? ''}
                    done={(message) => {
                      setEditing('')
                      setNotice(message)
                    }}
                  />
                )}
              </li>
            ))}
          </ol>
          {visible.length > limit && (
            <button
              className={styles.button}
              onClick={() => setLimit(limit + 20)}
            >
              Show more rounds
            </button>
          )}
        </section>
      )}
      {tab === 'Calendar' && (
        <JournalCalendar
          today={today}
          rounds={rounds}
          inspect={(date) => {
            setFilter({ ...defaultFilter, days: 0, date })
            setLimit(20)
            setTab('Rounds')
          }}
        />
      )}
      {tab === 'Sittings' && <JournalSessions rounds={rounds} />}
      {tab === 'Performance' && (
        <JournalPerformance rounds={rounds} today={today} />
      )}
      {tab === 'Daily practice' && <JournalDailies rounds={rounds} />}
      {tab === 'Backup' && (
        <JournalBackup
          activities={passport.activities}
          notes={notes}
          report={setNotice}
        />
      )}
    </>
  )
}
