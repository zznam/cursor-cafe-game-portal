'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Flag, Trophy } from 'lucide-react'
import {
  downloadDeskFile,
  readDeskEntries,
  setDeskEntry,
  useDeskEntries,
} from '@/lib/desk-storage'
import {
  formats,
  newTournament,
  parseTournament,
  recordResult,
  standingsCsv,
  tournamentBoard,
  undoResult,
  type Rules,
  type Tournament,
} from '@/lib/tournaments'
import { TournamentSetup, type TournamentGame } from './tournaments-setup'
import { MatchBoard } from './tournaments-matches'
import styles from './tournaments.module.css'

const bucket = 'tournaments'

async function updateStored(
  event: Tournament,
  change: (latest: Tournament) => Tournament,
) {
  const write = () => {
    const raw = readDeskEntries(bucket).find(([id]) => id === event.id)?.[1]
    if (!raw) throw new Error('This event could not be found in local storage.')
    const latest = parseTournament(raw)
    if (latest.revision !== event.revision)
      throw new Error(
        'The board changed in another tab. Review the updated matches and try again.',
      )
    const next = change(latest)
    setDeskEntry(bucket, event.id, JSON.stringify(next))
  }
  if (navigator.locks)
    await navigator.locks.request('cafe:tournament:' + event.id, write)
  else write()
}

export function TournamentDirector({ games }: { games: TournamentGame[] }) {
  const entries = useDeskEntries(bucket)
  const events = useMemo(() => {
    const saved: Tournament[] = []
    for (const [id, raw] of entries) {
      try {
        const event = parseTournament(raw)
        if (event.id === id) saved.push(event)
      } catch {
        /* Isolate damaged events so that other tournaments can still be opened. */
      }
    }
    return saved.sort(
      (a, b) => b.rules.start - a.rules.start || a.id.localeCompare(b.id),
    )
  }, [entries])
  const [selected, setSelected] = useState(''),
    [setup, setSetup] = useState<'new' | 'rematch' | null>(null)
  const [notice, setNotice] = useState(''),
    [problem, setProblem] = useState('')
  const summaryHeading = useRef<HTMLHeadingElement>(null)
  const focusNewEvent = useRef(false)
  const event = events.find((e) => e.id === selected) || events[0]
  const board = useMemo(
    () => (event ? tournamentBoard(event) : undefined),
    [event],
  )
  const champion = board?.standings.find((e) => e.seed === board.champion)
  const game = games.find((g) => g.slug === event?.rules.game)
  const gameName =
    game?.title ||
    (event?.rules.game === 'open-play' ? 'Host’s choice' : event?.rules.game)

  useEffect(() => {
    if (!setup && focusNewEvent.current && summaryHeading.current) {
      summaryHeading.current.focus()
      focusNewEvent.current = false
    }
  }, [event?.id, setup])

  function open(id: string) {
    setSelected(id)
    setSetup(null)
    setProblem('')
    setNotice('')
  }
  function saveNew(item: Tournament) {
    try {
      setDeskEntry(bucket, item.id, JSON.stringify(item))
    } catch {
      throw new Error('Allow local storage or free space to save this event.')
    }
    focusNewEvent.current = true
    open(item.id)
  }
  async function create(rules: Rules) {
    saveNew(newTournament(rules, crypto.randomUUID()))
    setNotice('Tournament saved on this device.')
  }
  async function restore(file: File | undefined) {
    if (!file) return
    try {
      if (file.size > 400_000)
        throw new Error('This tournament file is too large.')
      const input = parseTournament(await file.text())
      saveNew({ ...input, id: crypto.randomUUID(), revision: 0 })
      setNotice('Backup restored as a separate event.')
    } catch (err) {
      setProblem(
        err instanceof Error ? err.message : 'Could not restore this backup.',
      )
      setNotice('')
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <p className={styles.kicker}>
            <Flag size={15} aria-hidden="true" /> Community events
          </p>
          <h1>Tournament director</h1>
          <p>
            Run a bracket, assign stations, and record scores by hand. Events
            stay in this browser.
          </p>
        </div>
      </header>

      <div className={`${styles.toolbar} ${styles.noPrint}`}>
        {events.length > 0 && (
          <label>
            Saved event
            <select value={event?.id} onChange={(e) => open(e.target.value)}>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.rules.title} ·{' '}
                  {new Date(e.rules.start).toLocaleDateString()}
                </option>
              ))}
            </select>
          </label>
        )}
        {events.length > 0 && (
          <button
            className="action-secondary"
            onClick={() => {
              setSetup('new')
              setProblem('')
              setNotice('')
            }}
          >
            New tournament
          </button>
        )}
        <label className={styles.file}>
          Restore event backup
          <input
            aria-label="Restore event backup"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void restore(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      </div>
      {problem && (
        <p role="alert" className={styles.error}>
          {problem}
        </p>
      )}
      <p role="status" className={styles.notice}>
        {notice}
      </p>

      {setup || !event || !board ? (
        <TournamentSetup
          key={setup + (setup === 'rematch' ? event?.id : '')}
          games={games}
          initial={setup === 'rematch' ? event?.rules : undefined}
          onStart={create}
          onCancel={events.length ? () => setSetup(null) : undefined}
        />
      ) : (
        <>
          <section
            className={styles.scoreboard}
            aria-label="Tournament summary"
          >
            <div>
              <p className={styles.kicker}>
                {formats[event.rules.format]} ·{' '}
                {event.rules.doubles ? 'Doubles' : 'Singles'}
              </p>
              <h2 ref={summaryHeading} tabIndex={-1}>
                {event.rules.title}
              </h2>
              <p>
                {gameName} ·{' '}
                {event.rules.scoreOrder === 'low'
                  ? 'Lower score wins'
                  : 'Higher score wins'}{' '}
                · {board.standings.length} entrants · {event.rules.stations}{' '}
                {event.rules.stations === 1 ? 'station' : 'stations'}
              </p>
              {champion && (
                <p className={styles.champion}>
                  <Trophy aria-hidden="true" size={19} /> Champion ·{' '}
                  {champion.name}
                </p>
              )}
            </div>
            <div className={styles.tally}>
              <strong>{board.matches.filter((m) => m.score).length}</strong>
              <span>
                {board.complete ? 'Event complete' : 'Results recorded'}
              </span>
            </div>
          </section>
          <div className={`${styles.actions} ${styles.noPrint}`}>
            {game && (
              <Link className="action-secondary" href={`/games/${game.slug}`}>
                Play {game.title}
              </Link>
            )}
            <button
              className="action-secondary"
              disabled={!event.previous}
              onClick={async () => {
                try {
                  await updateStored(event, undoResult)
                  setNotice('Previous board restored.')
                  setProblem('')
                } catch (err) {
                  setProblem(
                    err instanceof Error ? err.message : 'Undo failed.',
                  )
                }
              }}
            >
              Undo last score change
            </button>
          </div>

          <div className={styles.layout}>
            <MatchBoard
              key={event.id}
              event={event}
              matches={board.matches}
              standings={board.standings}
              onSave={async (id, score) => {
                await updateStored(event, (current) =>
                  recordResult(current, id, score),
                )
                setNotice(score ? 'Result recorded.' : 'Result removed.')
                setProblem('')
              }}
            />
            <aside className={styles.side}>
              <section className={styles.sheet} aria-label="Standings">
                <h2>Standings</h2>
                <p className={styles.hint}>
                  {event.rules.format === 'knockout'
                    ? 'Bracket progression determines placement. Each match win earns 3 points.'
                    : 'Wins earn 3 points and draws earn 1. Ties use score difference, score for, then seed.'}
                  {event.rules.format !== 'knockout' &&
                    event.rules.playoff &&
                    ' The playoff decides the top two places separately.'}
                </p>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Place</th>
                      <th scope="col">Entrant</th>
                      <th scope="col">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {board.standings.map((p, i) => (
                      <tr key={p.seed}>
                        <td>{i + 1}</td>
                        <th scope="row">{p.name}</th>
                        <td>{p.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button
                  className={styles.utility}
                  onClick={() =>
                    downloadDeskFile(
                      standingsCsv(event),
                      'tournament-standings.csv',
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  Download standings CSV
                </button>
              </section>
              <section className={styles.sheet}>
                <h2>Event tools</h2>
                <div className={styles.toolList}>
                  <button
                    className="action-secondary"
                    onClick={() =>
                      downloadDeskFile(
                        JSON.stringify(event, null, 2),
                        'tournament-backup.json',
                        'application/json',
                      )
                    }
                  >
                    Back up event
                  </button>
                  <button
                    className="action-secondary"
                    onClick={() => {
                      setSetup('rematch')
                      setNotice('')
                      setProblem('')
                    }}
                  >
                    Set up rematch
                  </button>
                </div>
                <p className={styles.hint}>
                  A backup includes the roster, rules, scores, and last undo. A
                  rematch reuses the setup with a fresh board.
                </p>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
