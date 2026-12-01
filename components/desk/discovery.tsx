'use client'

import { useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePassport } from '@/hooks/use-passport'
import { useBrowserStorage } from '@/hooks/use-browser-storage'
import {
  useDeskEntries,
  setDeskEntry,
  useDeskClock,
  readDeskEntries,
} from '@/lib/desk-storage'
import { utcDate as dayKey } from '@/lib/play-journal'
import { gameCoverUrl } from '@/lib/game-cover'
import {
  cabinetCoverage,
  compareSlugs,
  discoveryDraw,
  eligibleGames,
  nextDuel,
  playHistory,
  readVotes,
  recommendations,
  rediscover,
  sharedTraits,
  type DiscoveryGame,
} from '@/lib/discovery-desk'
import { ShareResult } from '@/components/share-result'
import styles from '@/app/desk/desk.module.css'

const tabs = [
  'For you',
  'Taste training',
  'Compare',
  'Similar games',
  'Explore',
  'Discovery draw',
] as const
function GamePick({
  game,
  reason,
  children,
}: {
  game: DiscoveryGame
  reason: string
  children?: ReactNode
}) {
  return (
    <article className={styles.pick}>
      <Link href={`/games/${game.slug}`}>
        <Image
          src={gameCoverUrl(game)}
          width={320}
          height={180}
          unoptimized
          alt=""
        />
        <h3>{game.title}</h3>
      </Link>
      <small>
        {game.category} ·{' '}
        {game.sessionMinutes ? `${game.sessionMinutes} min` : 'Open session'}
      </small>
      <p>{reason}</p>
      {children}
    </article>
  )
}

export function DiscoveryDesk({
  games,
  initialCompare,
  asOf,
}: {
  games: DiscoveryGame[]
  initialCompare: string
  asOf: number
}) {
  const passport = usePassport()
  const stored = useBrowserStorage('favorites')
  const hidden = useDeskEntries('snooze'),
    opinions = useDeskEntries('duels'),
    deck = useDeskEntries('draw')
  const [tab, setTab] = useState<(typeof tabs)[number]>(
    initialCompare ? 'Compare' : 'For you',
  )
  const [compare, setCompare] = useState(() =>
    compareSlugs(initialCompare, games).map((g) => g.slug),
  )
  const [hideEqual, setHideEqual] = useState(false)
  const [touch, setTouch] = useState(false),
    [minutes, setMinutes] = useState(0)
  const [seed, setSeed] = useState(games[0]?.slug ?? ''),
    [days, setDays] = useState(7)
  const [category, setCategory] = useState(''),
    [notice, setNotice] = useState('')
  const now = useDeskClock(asOf)
  const [lastDraw, setLastDraw] = useState('')
  const today = dayKey(now)
  let favorites = new Set<string>()
  try {
    const ids: unknown = JSON.parse(stored || '[]')
    if (Array.isArray(ids))
      favorites = new Set(ids.filter((id) => typeof id === 'string'))
  } catch {
    /* Invalid legacy favorites. */
  }
  const history = playHistory(passport.activities)
  const pool = eligibleGames(games, touch, minutes, hidden, now)
  const votes = readVotes(opinions, games)
  const ranked =
    tab === 'For you'
      ? recommendations(pool, games, history, favorites, votes)
      : []
  const pair = tab === 'Taste training' ? nextDuel(pool, votes) : undefined
  const selected = compareSlugs(compare.join(','), games)
  const reference = games.find((game) => game.slug === seed)
  const matches =
    tab === 'Similar games' && reference
      ? pool
          .filter((game) => game.slug !== reference.slug)
          .map((game) => ({ game, ...sharedTraits(reference, game) }))
          .filter((match) => match.score > 0)
          .sort(
            (a, b) =>
              b.score - a.score || a.game.title.localeCompare(b.game.title),
          )
      : []
  const pastGames =
    tab === 'Explore' ? rediscover(pool, history, now, days) : []
  const drawn = new Set(
    [...deck].filter(([, date]) => date === today).map(([slug]) => slug),
  )
  const next = discoveryDraw(pool, today, drawn)
  const currentDraw = pool.find(
    (game) => game.slug === lastDraw && drawn.has(game.slug),
  )
  const snoozed = games.filter((game) => Number(hidden.get(game.slug)) > now)
  function displayName(game: DiscoveryGame) {
    return games.some(
      (other) => other.slug !== game.slug && other.title === game.title,
    )
      ? `${game.title} (${game.category})`
      : game.title
  }
  async function drawCabinet() {
    const choose = () => {
      const currentTime = Date.now()
      const date = dayKey(currentTime)
      const drawn = new Set(
        readDeskEntries('draw')
          .filter(([, day]) => day === date)
          .map(([slug]) => slug),
      )
      const eligible = eligibleGames(
        games,
        touch,
        minutes,
        new Map(readDeskEntries('snooze')),
        currentTime,
      )
      const choice = discoveryDraw(eligible, date, drawn)
      if (!choice) {
        setNotice('All eligible cabinets have been drawn today.')
        return
      }
      if (save('draw', choice.slug, date, `Drew ${choice.title}.`))
        setLastDraw(choice.slug)
    }
    if (navigator.locks)
      await navigator.locks.request('cafe-discovery-draw', choose)
    else choose()
  }
  function save(
    bucket: string,
    key: string,
    value: string | null,
    success: string,
  ) {
    try {
      setDeskEntry(bucket, key, value)
      setNotice(success)
      return true
    } catch {
      setNotice(
        'Browser storage is unavailable. Your change could not be saved.',
      )
      return false
    }
  }
  const fields: [string, (g: DiscoveryGame) => string][] = [
    ['Category', (g) => g.category],
    ['Mood', (g) => g.mood || 'Unspecified'],
    [
      'Length',
      (g) => (g.sessionMinutes ? `${g.sessionMinutes} min` : 'Open session'),
    ],
    ['Input', (g) => (g.touch ? 'Touch + desktop' : 'Keyboard / mouse')],
    [
      'Rating',
      (g) =>
        g.totalRatings
          ? `${g.averageRating.toFixed(1)} from ${g.totalRatings}`
          : 'Unrated',
    ],
    ['Your plays', (g) => String(history.get(g.slug)?.count ?? 0)],
    ['Tags', (g) => g.tags.join(', ') || 'None'],
  ]
  return (
    <>
      <div className={styles.tabs} role="group" aria-label="Discovery tools">
        {tabs.map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              setTab(name)
              setNotice('')
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {tab !== 'Compare' && (
        <div className={styles.controls}>
          <label>
            Available time
            <select
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              <option value={0}>Any length</option>
              {[3, 5, 10].map((n) => (
                <option value={n} key={n}>
                  Up to {n} minutes
                </option>
              ))}
            </select>
          </label>
          <button
            className={styles.button}
            aria-pressed={touch}
            onClick={() => setTouch(!touch)}
          >
            Touch friendly only
          </button>
        </div>
      )}
      <p role="status" className={styles.status}>
        {notice}
      </p>
      {tab === 'For you' && (
        <>
          <section className={styles.panel}>
            <h2>Recommended cabinets</h2>
            <p className={styles.detail}>
              Sorted using your play history, favorites, and taste votes.
            </p>
            <div className={styles.picks}>
              {ranked.slice(0, 6).map(({ game, reason }) => (
                <GamePick key={game.slug} game={game} reason={reason}>
                  <button
                    className={styles.button}
                    aria-label={`Snooze ${game.title} for a week`}
                    onClick={() =>
                      save(
                        'snooze',
                        game.slug,
                        String(now + 7 * 86400000),
                        `${game.title} snoozed for a week.`,
                      )
                    }
                  >
                    Snooze a week
                  </button>
                </GamePick>
              ))}
            </div>
            {!pool.length && (
              <p className={styles.empty}>
                No eligible cabinets. Broaden your filters or restore a snoozed
                game.
              </p>
            )}
          </section>
          {snoozed.length > 0 && (
            <section className={styles.panel}>
              <h2>Snoozed games</h2>
              {snoozed.map((game) => (
                <div key={game.slug} className={styles.row}>
                  <div>
                    {game.title}
                    <small>
                      Returns {dayKey(Number(hidden.get(game.slug)))}
                    </small>
                  </div>
                  <button
                    className={styles.button}
                    onClick={() =>
                      save('snooze', game.slug, null, `${game.title} restored.`)
                    }
                  >
                    Restore {game.title}
                  </button>
                </div>
              ))}
            </section>
          )}
        </>
      )}
      {tab === 'Taste training' && (
        <section className={styles.panel}>
          <h2>Which would you play?</h2>
          <p className={styles.detail}>
            Your picks teach the recommendations which games and genres to
            favor.
          </p>
          {pair ? (
            <div className={styles.picks}>
              {pair.map((game, i) => (
                <GamePick key={game.slug} game={game} reason={game.description}>
                  <button
                    className={styles.button}
                    onClick={() =>
                      save(
                        'duels',
                        [game.slug, pair[1 - i].slug].sort().join('/'),
                        JSON.stringify({
                          winner: game.slug,
                          loser: pair[1 - i].slug,
                        }),
                        `Preference saved for ${game.title}.`,
                      )
                    }
                  >
                    Prefer {game.title}
                  </button>
                </GamePick>
              ))}
            </div>
          ) : (
            <p className={styles.empty}>No new pair fits these filters.</p>
          )}
          {votes.length > 0 && (
            <details className={styles.section}>
              <summary>Review votes ({votes.length})</summary>
              {votes.map((v) => (
                <div key={v.winner + '/' + v.loser} className={styles.row}>
                  <div>
                    {games.find((g) => g.slug === v.winner)?.title} over{' '}
                    {games.find((g) => g.slug === v.loser)?.title}
                  </div>
                  <button
                    className={styles.button}
                    onClick={() =>
                      save(
                        'duels',
                        [v.winner, v.loser].sort().join('/'),
                        null,
                        'Vote removed.',
                      )
                    }
                  >
                    Undo vote
                  </button>
                </div>
              ))}
            </details>
          )}
        </section>
      )}
      {tab === 'Compare' && (
        <section className={styles.panel}>
          <h2>Compare cabinets</h2>
          <p className={styles.detail}>
            Choose up to three games. Share the lineup with another player.
          </p>
          <div className={styles.controls}>
            <label>
              Add a game
              <select
                value=""
                disabled={selected.length >= 3}
                onChange={(e) => setCompare([...compare, e.target.value])}
              >
                <option value="">Choose a cabinet</option>
                {games
                  .filter((g) => !compare.includes(g.slug))
                  .map((g) => (
                    <option key={g.slug} value={g.slug}>
                      {displayName(g)}
                    </option>
                  ))}
              </select>
            </label>
            {selected.length > 1 && (
              <button
                className={styles.button}
                aria-pressed={hideEqual}
                onClick={() => setHideEqual(!hideEqual)}
              >
                Differences only
              </button>
            )}
          </div>
          {selected.length > 0 && (
            <>
              <div
                className={styles.tableWrap}
                role="region"
                aria-label="Cabinet comparison table"
                tabIndex={0}
              >
                <table className={styles.table}>
                  <caption className="sr-only">
                    Selected game comparison
                  </caption>
                  <thead>
                    <tr>
                      <th>Attribute</th>
                      {selected.map((g) => (
                        <th key={g.slug}>
                          <Link href={`/games/${g.slug}`}>{g.title}</Link>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {fields
                      .filter(
                        ([, value]) =>
                          !hideEqual ||
                          selected.length < 2 ||
                          new Set(selected.map(value)).size > 1,
                      )
                      .map(([name, value]) => (
                        <tr key={name}>
                          <th scope="row">{name}</th>
                          {selected.map((g) => (
                            <td key={g.slug}>{value(g)}</td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.controls}>
                {selected.map((g) => (
                  <button
                    className={styles.button}
                    key={g.slug}
                    onClick={() =>
                      setCompare(compare.filter((s) => s !== g.slug))
                    }
                  >
                    Remove {displayName(g)}
                  </button>
                ))}
                {passport.loaded && (
                  <ShareResult
                    text={`${window.location.origin}/discover?compare=${encodeURIComponent(compare.join(','))}`}
                    label="Share comparison"
                  />
                )}
              </div>
            </>
          )}
        </section>
      )}
      {tab === 'Similar games' && (
        <section className={styles.panel}>
          <h2>Find a game like…</h2>
          <div className={styles.controls}>
            <label>
              Reference game
              <select value={seed} onChange={(e) => setSeed(e.target.value)}>
                {games.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {displayName(g)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.picks}>
            {matches.slice(0, 6).map(({ game, reasons }) => (
              <GamePick
                key={game.slug}
                game={game}
                reason={`In common: ${reasons.join(', ')}`}
              />
            ))}
          </div>
          {!matches.length && (
            <p className={styles.empty}>No similar games fit your filters.</p>
          )}
        </section>
      )}
      {tab === 'Explore' && (
        <>
          <section className={styles.panel}>
            <h2>Unplayed by category</h2>
            <p className={styles.detail}>
              See which eligible cabinets are missing from your passport.
            </p>
            <div className={styles.controls}>
              {cabinetCoverage(pool, history).map(([name, stat]) => (
                <button
                  key={name}
                  className={styles.button}
                  aria-pressed={category === name}
                  onClick={() => setCategory(name)}
                >
                  {name} · {stat.seen}/{stat.total}
                </button>
              ))}
            </div>
            {category && (
              <div className={styles.list}>
                {pool
                  .filter(
                    (g) => g.category === category && !history.has(g.slug),
                  )
                  .map((g) => (
                    <Link
                      key={g.slug}
                      className={styles.smallLink}
                      href={`/games/${g.slug}`}
                    >
                      Play {g.title}
                    </Link>
                  ))}
                {!pool.some(
                  (g) => g.category === category && !history.has(g.slug),
                ) && <p>No unplayed games here.</p>}
              </div>
            )}
          </section>
          <section className={styles.panel}>
            <h2>Rediscover past games</h2>
            <div className={styles.controls}>
              <label>
                Last played
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                >
                  {[1, 7, 30, 90].map((n) => (
                    <option value={n} key={n}>
                      At least {n} days ago
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {pastGames.map(({ game, count, last }) => (
              <div key={game.slug} className={styles.row}>
                <div>
                  <strong>{game.title}</strong>
                  <small>
                    Last played {dayKey(last)} · {count} rounds
                  </small>
                </div>
                <Link className={styles.smallLink} href={`/games/${game.slug}`}>
                  Play again
                </Link>
              </div>
            ))}
            {!pastGames.length && (
              <p className={styles.empty}>No past games match this interval.</p>
            )}
          </section>
        </>
      )}
      {tab === 'Discovery draw' && (
        <section className={styles.panel}>
          <h2>Daily discovery draw</h2>
          <p className={styles.detail}>
            Draw from the eligible cabinets once each per UTC day.{' '}
            {pool.filter((g) => !drawn.has(g.slug)).length} remaining for{' '}
            {today}.
          </p>
          <div className={styles.controls}>
            <button
              className={styles.button}
              disabled={!next}
              onClick={drawCabinet}
            >
              Draw a cabinet
            </button>
          </div>
          {currentDraw && (
            <div className={styles.picks}>
              <GamePick game={currentDraw} reason={currentDraw.description} />
            </div>
          )}
          {drawn.size > 0 && (
            <details className={styles.section}>
              <summary>Today’s draws ({drawn.size})</summary>
              {games
                .filter((g) => drawn.has(g.slug))
                .map((g) => (
                  <div className={styles.row} key={g.slug}>
                    <Link href={`/games/${g.slug}`}>{g.title}</Link>
                  </div>
                ))}
            </details>
          )}
        </section>
      )}
    </>
  )
}
