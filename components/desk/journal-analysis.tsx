'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  calendarMonth,
  compareRounds,
  dailyDebrief,
  periodComparison,
  scoreTimeline,
  sittings,
  utcDate,
  type JournalRound,
} from '@/lib/play-journal'
import { LOWER_IS_BETTER } from '@/lib/game-score'
import styles from '@/app/desk/desk.module.css'

export const stamp = (time: number) =>
  new Date(time).toISOString().slice(0, 16).replace('T', ' ')
export function JournalCalendar({
  rounds,
  today,
  inspect,
}: {
  rounds: JournalRound[]
  today: string
  inspect: (date: string) => void
}) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const cells = calendarMonth(rounds, month)
  const offset = (new Date(month + '-01T00:00:00Z').getUTCDay() + 6) % 7
  function step(delta: number) {
    const next = new Date(month + '-01T00:00:00Z')
    next.setUTCMonth(next.getUTCMonth() + delta)
    setMonth(utcDate(+next).slice(0, 7))
  }
  return (
    <section className={styles.panel}>
      <h2>Activity calendar</h2>
      <div className={styles.controls}>
        <button className={styles.button} onClick={() => step(-1)}>
          Previous month
        </button>
        <strong>{month}</strong>
        <button
          className={styles.button}
          disabled={month >= today.slice(0, 7)}
          onClick={() => step(1)}
        >
          Next month
        </button>
      </div>
      <div className={styles.calendar}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={i} />
        ))}
        {cells.map((c) => (
          <button
            key={c.date}
            disabled={!c.plays}
            data-active={c.plays > 0}
            aria-label={`${c.date}: ${c.plays} ${c.plays === 1 ? 'round' : 'rounds'}, ${c.finished} finished`}
            onClick={() => inspect(c.date)}
          >
            {Number(c.date.slice(8))}
            {c.plays > 0 && <small> · {c.plays}</small>}
          </button>
        ))}
      </div>
      <p className={styles.detail}>
        Select a day with activity to see its rounds.
      </p>
    </section>
  )
}

export function JournalSessions({ rounds }: { rounds: JournalRound[] }) {
  const [gap, setGap] = useState(30),
    [limit, setLimit] = useState(12)
  const sessions = sittings(rounds, gap)
  return (
    <section className={styles.panel}>
      <h2>Play sittings</h2>
      <p className={styles.detail}>
        Group rounds by the break between recorded events. The span runs from
        first play to the last recorded event.
      </p>
      <div className={styles.controls}>
        <label>
          Start a new sitting after
          <select
            value={gap}
            onChange={(e) => {
              setGap(Number(e.target.value))
              setLimit(12)
            }}
          >
            {[10, 30, 60].map((n) => (
              <option key={n} value={n}>
                {n} minutes idle
              </option>
            ))}
          </select>
        </label>
      </div>
      {!sessions.length && (
        <p className={styles.empty}>
          Play a round to start your first sitting.
        </p>
      )}
      {sessions.slice(0, limit).map((s) => (
        <details key={s.rounds[0].run} className={styles.panel}>
          <summary>
            <strong>{stamp(s.start)}</strong> · {s.rounds.length}{' '}
            {s.rounds.length === 1 ? 'round' : 'rounds'} ·{' '}
            {Math.round((s.end - s.start) / 60000)} min span
          </summary>
          <ol>
            {s.rounds.map((r) => (
              <li className={styles.row} key={r.run}>
                <div>
                  <Link href={`/games/${r.slug}`}>{r.title}</Link>
                  <small>
                    {stamp(r.start)} · {r.result?.label ?? 'Unfinished'}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        </details>
      ))}
      {sessions.length > limit && (
        <button className={styles.button} onClick={() => setLimit(limit + 12)}>
          Show more sittings
        </button>
      )}
    </section>
  )
}

export function JournalPerformance({
  rounds,
  today,
}: {
  rounds: JournalRound[]
  today: string
}) {
  const [until, setUntil] = useState(today),
    [days, setDays] = useState(7)
  const { current, previous } = periodComparison(rounds, until, days)
  const finishedGames = [
    ...new Map(rounds.filter((r) => r.result).map((r) => [r.slug, r.title])),
  ]
  const [chosen, setChosen] = useState('')
  const slug = finishedGames.some(([k]) => k === chosen)
    ? chosen
    : (finishedGames[0]?.[0] ?? '')
  const history = scoreTimeline(rounds, slug)
  const [recordsOnly, setRecordsOnly] = useState(false)
  const [first, setFirst] = useState(''),
    [second, setSecond] = useState('')
  const a = history.find((r) => r.round.run === first) ?? history[0]
  const b = history.find((r) => r.round.run === second) ?? history.at(-1)
  const comparison = a && b ? compareRounds(a.round, b.round) : undefined
  const [limit, setLimit] = useState(20)
  const visible = history.filter((r) => !recordsOnly || r.record).reverse()
  const metrics = [
    ['Rounds', 'rounds'],
    ['Finishes', 'finished'],
    ['Distinct games', 'games'],
    ['Active days', 'days'],
    ['Completion (%)', 'completion'],
  ] as const
  return (
    <>
      <section className={styles.panel}>
        <h2>Compare periods</h2>
        <div className={styles.controls}>
          <label>
            Period ending
            <input
              type="date"
              max={today}
              value={until}
              onChange={(e) => {
                if (e.target.value && e.target.value <= today)
                  setUntil(e.target.value)
              }}
            />
          </label>
          <label>
            Window
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              {[7, 14, 30, 90].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </select>
          </label>
        </div>
        <div
          className={styles.tableWrap}
          role="region"
          aria-label="Period comparison table"
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Measure</th>
                <th>Ending {previous.last}</th>
                <th>Ending {current.last}</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map(([name, k]) => (
                <tr key={k}>
                  <th scope="row">{name}</th>
                  <td>{previous[k]}</td>
                  <td>{current[k]}</td>
                  <td>
                    {current[k] > previous[k] ? '+' : ''}
                    {current[k] - previous[k]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={styles.panel}>
        <h2>Score progression</h2>
        {!finishedGames.length ? (
          <p className={styles.empty}>
            Finish a round to compare scores within that game.
          </p>
        ) : (
          <>
            <div className={styles.controls}>
              <label>
                Game
                <select
                  value={slug}
                  onChange={(e) => {
                    setChosen(e.target.value)
                    setFirst('')
                    setSecond('')
                    setLimit(20)
                  }}
                >
                  {finishedGames.map(([s, t]) => (
                    <option value={s} key={s}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className={styles.button}
                aria-pressed={recordsOnly}
                onClick={() => setRecordsOnly(!recordsOnly)}
              >
                Records only
              </button>
            </div>
            <p className={styles.detail}>
              {LOWER_IS_BETTER.has(slug) ? 'Lower' : 'Higher'} scores rank
              first. Current best: {history.at(-1)?.best.label}.
            </p>
            <div
              className={styles.tableWrap}
              role="region"
              aria-label="Score progression table"
              tabIndex={0}
            >
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Finished (UTC)</th>
                    <th>Result</th>
                    <th>Best at the time</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.slice(0, limit).map((r) => (
                    <tr key={r.round.run}>
                      <td>{stamp(r.round.end!)}</td>
                      <td>{r.result.label}</td>
                      <td>
                        {r.best.label}
                        {r.record ? ' · Record' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visible.length > limit && (
              <button
                className={styles.button}
                onClick={() => setLimit(limit + 20)}
              >
                More results
              </button>
            )}
            {history.length > 1 && (
              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Compare two rounds</h3>
                <div className={styles.controls}>
                  {['First round', 'Second round'].map((title, i) => {
                    return (
                      <label key={title}>
                        {title}
                        <select
                          value={(i === 0 ? a : b)?.round.run}
                          onChange={(e) =>
                            (i === 0 ? setFirst : setSecond)(e.target.value)
                          }
                        >
                          {history.map((r, index) => (
                            <option key={r.round.run} value={r.round.run}>
                              #{index + 1} · {stamp(r.round.end!)} ·{' '}
                              {r.result.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )
                  })}
                </div>
                <p>
                  {comparison
                    ? `${comparison.winner === 'tie' ? 'Tied results' : comparison.winner === 'first' ? 'First round ranks higher' : 'Second round ranks higher'}. Score difference: ${comparison.difference}. Recorded duration change: ${Math.round((comparison.elapsedDelta ?? 0) / 1000)} s.`
                    : 'Select two different rounds.'}
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}

export function JournalDailies({ rounds }: { rounds: JournalRound[] }) {
  const groups = dailyDebrief(rounds)
  return (
    <section className={styles.panel}>
      <h2>Daily practice debrief</h2>
      <p className={styles.detail}>
        Compare your official result with later practice on the same dated
        puzzle.
      </p>
      {!groups.length ? (
        <p className={styles.empty}>
          Your first daily attempt will appear here.{' '}
          <Link className={styles.smallLink} href="/daily">
            Open daily brew
          </Link>
        </p>
      ) : (
        <div
          className={styles.tableWrap}
          role="region"
          aria-label="Daily practice results table"
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Daily</th>
                <th>Attempts</th>
                <th>Official best</th>
                <th>Practice best</th>
                <th>Replay</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.date + g.slug}>
                  <th scope="row">
                    {g.title}
                    <br />
                    {g.date}
                  </th>
                  <td>{g.tries}</td>
                  <td>{g.ranked?.label ?? 'No result'}</td>
                  <td>{g.practice?.label ?? 'No result'}</td>
                  <td>
                    <Link
                      className={styles.smallLink}
                      href={`/daily?date=${g.date}`}
                    >
                      Open puzzle
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
