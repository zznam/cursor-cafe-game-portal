'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Check, Clock3, Play } from 'lucide-react'
import {
  changeQueue,
  fitBudget,
  newSession,
  sessionReport,
  shelfSlugs,
  shuffled,
  type Library,
  type Session,
  type SessionStep,
  type ShelfGame,
} from '@/lib/collections'
import type { Activity } from '@/lib/passport'
import type { LibraryEdit } from './collections-workspace'
import styles from './collections.module.css'

export function CollectionSessions({
  games,
  library,
  activities,
  played,
  save,
  history,
}: {
  games: ShelfGame[]
  library: Library
  activities: Activity[]
  played: Set<string>
  save: LibraryEdit
  history: boolean
}) {
  const router = useRouter()
  const requested = useSearchParams().get('shelf')
  const [selected, select] = useState(requested ?? '')
  const [mode, setMode] = useState<'ordered' | 'budget' | 'shuffle'>('ordered')
  const [minutes, setMinutes] = useState(15)
  const [limit, setLimit] = useState(4)
  const [touch, setTouch] = useState(false)
  const [unplayed, setUnplayed] = useState(false)
  const [shuffledOrder, setShuffledOrder] = useState<string[]>([])
  const [confirmEnd, setConfirmEnd] = useState(false)
  const catalog = new Map(games.map((game) => [game.slug, game]))
  const shelves = library.shelves.filter((shelf) => !shelf.archived)
  const shelf =
    shelves.find((item) => item.id === selected) ??
    shelves.find((item) => item.id === requested) ??
    shelves[0]
  const active = library.sessions.find((session) => !session.endedAt)
  const finished = library.sessions
    .filter((session) => session.endedAt)
    .slice()
    .reverse()
  const recentFirst = finished.find((session) => session.shelfId === shelf?.id)
    ?.steps[0]?.slug
  const slugs = shelf ? shelfSlugs(shelf, games, played) : []
  const missing = slugs.filter((slug) => !catalog.has(slug))
  const eligible = slugs.flatMap((slug) => {
    const game = catalog.get(slug)
    return game && (!touch || game.touch) && (!unplayed || !played.has(slug))
      ? [game]
      : []
  })
  const pinned = shuffledOrder.filter((slug) =>
    eligible.some((game) => game.slug === slug),
  )
  const randomPreview = [
    ...pinned,
    ...eligible
      .map((game) => game.slug)
      .filter((slug) => !pinned.includes(slug)),
  ].map((slug) => catalog.get(slug)!)
  const queue =
    mode === 'budget'
      ? fitBudget(eligible, minutes, limit)
      : mode === 'shuffle'
        ? randomPreview
        : eligible
  const duration = queue.reduce(
    (sum, game) => sum + (game.sessionMinutes ?? 0),
    0,
  )
  const unknown = queue.filter((game) => !game.sessionMinutes).length

  async function start(shelfId: string, name: string, items: ShelfGame[]) {
    if (!items.length) return
    const session = newSession(
      shelfId,
      name,
      items,
      crypto.randomUUID(),
      new Date().toISOString(),
    )
    if (
      await save((library) => {
        if (library.sessions.some((item) => !item.endedAt))
          throw new Error('Finish the active session before starting another.')
        return { ...library, sessions: [...library.sessions, session] }
      }, 'Session ready. Play a game to record a round.')
    ) {
      setConfirmEnd(false)
      router.push('/collections?view=sessions', { scroll: false })
    }
  }
  function updateSession(
    sessionId: string,
    update: (session: Session) => Session,
    note = '',
  ) {
    return save(
      (library) => ({
        ...library,
        sessions: library.sessions.map((item) =>
          item.id === sessionId ? update(item) : item,
        ),
      }),
      note,
    )
  }
  function replayable(steps: SessionStep[]) {
    return steps.flatMap((step) => catalog.get(step.slug) ?? [])
  }

  if (history)
    return (
      <section className={styles.panel} aria-label="Session history">
        <h2>Session history</h2>
        {!finished.length && (
          <p>Finished sessions appear here with their rounds and results.</p>
        )}
        {active && (
          <Link className={styles.second} href="/collections?view=sessions">
            Resume active session
          </Link>
        )}
        {finished.map((session, index) => {
          const report = sessionReport(session, activities)
          const remainder = report.rows.filter((row) => !row.plays)
          return (
            <details
              key={session.id}
              className={styles.history}
              open={index === 0 || undefined}
            >
              <summary>
                {session.title} ·{' '}
                {new Date(session.startedAt).toLocaleDateString()} ·{' '}
                {report.played}/{session.steps.length} played
              </summary>
              <p>
                {report.rounds} {report.rounds === 1 ? 'round' : 'rounds'}{' '}
                started · {report.finishes} recorded{' '}
                {report.finishes === 1 ? 'result' : 'results'} ·{' '}
                {report.skipped} skipped
              </p>
              <ul>
                {report.rows.map((step) => {
                  const labels = step.scores
                    .map((score) => score.label)
                    .filter(Boolean)
                  const outcome = step.plays
                    ? `${step.plays} round${step.plays === 1 ? '' : 's'}`
                    : step.skipped
                      ? 'Skipped'
                      : 'Unplayed'
                  return (
                    <li key={step.slug}>
                      <strong>{step.title}</strong> ·{' '}
                      {[outcome, ...labels].join(' · ')}
                    </li>
                  )
                })}
              </ul>
              <div className={styles.actions}>
                <button
                  className={styles.second}
                  disabled={!!active || !replayable(session.steps).length}
                  onClick={() =>
                    void start(
                      session.shelfId,
                      session.title,
                      replayable(session.steps),
                    )
                  }
                >
                  Replay session
                </button>
                <button
                  className={styles.second}
                  disabled={!!active || !replayable(remainder).length}
                  onClick={() =>
                    void start(
                      session.shelfId,
                      session.title,
                      replayable(remainder),
                    )
                  }
                >
                  Plan unfinished games
                </button>
              </div>
            </details>
          )
        })}
      </section>
    )

  if (active) {
    const report = sessionReport(active, activities)
    const next = report.next
    const at = () => new Date().toISOString()
    return (
      <section className={styles.panel} aria-label="Active session">
        <span className={styles.meta}>Active session</span>
        <h2 className={styles.big}>{active.title}</h2>
        <div className={styles.coverage}>
          <span>
            {report.played} of {active.steps.length} games played
          </span>
          <progress
            value={report.played}
            max={active.steps.length}
            aria-label="Session progress"
          />
        </div>
        {next && (
          <div className={styles.inset}>
            <span className={styles.meta}>Up next</span>
            <h3>{next.title}</h3>
            <p>
              {catalog.has(next.slug)
                ? 'Launch the game, start a round, then return here to continue.'
                : 'This game is no longer available. Skip it to continue.'}
            </p>
            <div className={styles.actions}>
              {catalog.has(next.slug) && (
                <Link
                  className={styles.primary}
                  href={`/games/${next.slug}`}
                  onClick={async (e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
                      void updateSession(active.id, (session) =>
                        changeQueue(session, next.slug, 'launch', at()),
                      )
                      return
                    }
                    e.preventDefault()
                    if (
                      await updateSession(active.id, (session) =>
                        changeQueue(session, next.slug, 'launch', at()),
                      )
                    )
                      router.push(`/games/${next.slug}`)
                  }}
                >
                  <Play size={16} />
                  Launch {next.title}
                </Link>
              )}
              <button
                className={styles.second}
                disabled={
                  report.rows.filter((step) => !step.skipped && !step.plays)
                    .length < 2
                }
                onClick={() =>
                  void updateSession(active.id, (session) =>
                    changeQueue(session, next.slug, 'defer', at()),
                  )
                }
              >
                Move to end
              </button>
              <button
                className={styles.second}
                onClick={() =>
                  void updateSession(
                    active.id,
                    (session) => changeQueue(session, next.slug, 'skip', at()),
                    `Skipped ${next.title}.`,
                  )
                }
              >
                Skip this game
              </button>
            </div>
          </div>
        )}
        <ol className={styles.sessionList}>
          {report.rows.map((step) => (
            <li key={step.slug}>
              <strong>{step.title}</strong>
              <span>
                {step.plays
                  ? 'Played'
                  : step.skipped
                    ? 'Skipped'
                    : step.slug === next?.slug
                      ? 'Up next'
                      : 'Queued'}
              </span>
            </li>
          ))}
        </ol>
        {confirmEnd || !next ? (
          <div className={styles.actions}>
            <button
              className={styles.primary}
              onClick={async () => {
                if (
                  await updateSession(
                    active.id,
                    (session) => ({
                      ...session,
                      endedAt: session.endedAt ?? at(),
                    }),
                    'Session saved in your history.',
                  )
                ) {
                  setConfirmEnd(false)
                  router.push('/collections?view=history', { scroll: false })
                }
              }}
            >
              Save session recap
            </button>
            {next && (
              <button
                className={styles.second}
                onClick={() => setConfirmEnd(false)}
              >
                Keep playing
              </button>
            )}
          </div>
        ) : (
          <button className={styles.second} onClick={() => setConfirmEnd(true)}>
            Finish session early
          </button>
        )}
      </section>
    )
  }

  if (!shelf)
    return (
      <section className={styles.empty}>
        <Clock3 size={42} />
        <h2>Plan your first session</h2>
        <p>Create a collection to choose which games go into your queue.</p>
        <Link className={styles.primary} href="/collections">
          Go to shelves
        </Link>
      </section>
    )

  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <h2>Session planner</h2>
        <label>
          Source shelf
          <select
            aria-label="Source shelf"
            value={shelf.id}
            onChange={(e) => {
              select(e.target.value)
              setMode('ordered')
              setShuffledOrder([])
            }}
          >
            {shelves.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Planning method
          <select
            aria-label="Planning method"
            value={mode}
            onChange={(e) => {
              const next = e.target.value as typeof mode
              setMode(next)
              if (next === 'shuffle')
                setShuffledOrder(
                  shuffled(eligible, recentFirst).map((game) => game.slug),
                )
            }}
          >
            <option value="ordered">Use shelf order</option>
            <option value="budget">Fit a time budget</option>
            <option value="shuffle">Shuffle games</option>
          </select>
        </label>
        {mode === 'budget' && (
          <>
            <label>
              Break length
              <select
                aria-label="Break length"
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
              >
                {[3, 5, 10, 15, 20, 30, 45, 60, 90, 120].map((n) => (
                  <option key={n} value={n}>
                    {n} minutes
                  </option>
                ))}
              </select>
            </label>
            <label>
              Maximum games
              <select
                aria-label="Maximum games"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 8, 12].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <p>
              Uses estimated round lengths to fill your break. Games without an
              estimate are excluded.
            </p>
          </>
        )}
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={touch}
            onChange={(e) => setTouch(e.target.checked)}
          />
          Touch games only
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={unplayed}
            onChange={(e) => setUnplayed(e.target.checked)}
          />
          New to me
        </label>
        {mode === 'shuffle' && (
          <button
            className={styles.second}
            disabled={eligible.length < 2}
            onClick={() =>
              setShuffledOrder(
                shuffled(eligible, queue[0]?.slug).map((game) => game.slug),
              )
            }
          >
            Reshuffle queue
          </button>
        )}
      </section>
      <section className={styles.panel}>
        <span className={styles.meta}>Queue preview</span>
        <h2 className={styles.big}>{shelf.name}</h2>
        <p>
          {queue.length} games · {duration} estimated minutes
          {unknown > 0 && ` + ${unknown} untimed`}
        </p>
        {missing.length > 0 && (
          <p>
            {missing.length} unavailable{' '}
            {missing.length === 1 ? 'game stays' : 'games stay'} on the shelf
            and out of this queue.
          </p>
        )}
        <ol className={styles.sessionList}>
          {queue.map((game) => (
            <li key={game.slug}>
              <strong>{game.title}</strong>
              <span>
                {game.sessionMinutes ? `${game.sessionMinutes} min` : 'Untimed'}
              </span>
            </li>
          ))}
        </ol>
        {queue.length ? (
          <button
            className={styles.primary}
            onClick={() => void start(shelf.id, shelf.name, queue)}
          >
            <Check size={16} />
            Start session
          </button>
        ) : (
          <p>No games fit. Adjust the plan or add games to this shelf.</p>
        )}
      </section>
    </div>
  )
}
