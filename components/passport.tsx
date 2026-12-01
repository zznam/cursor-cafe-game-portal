'use client'
import Link from 'next/link'
import { BookOpen, Stamp, Award } from 'lucide-react'
import styles from '@/app/play-pages.module.css'
import { usePassport } from '@/hooks/use-passport'
import { BADGES, dailyStreak, weeklyRecap } from '@/lib/passport'
import type { GameMetadata } from '@/types/game'
export function Passport({ games }: { games: GameMetadata[] }) {
  const progress = usePassport()
  const streak = dailyStreak(
    progress.finishedDates,
    new Date().toISOString().slice(0, 10),
  )
  const titles = Object.fromEntries(games.map((g) => [g.slug, g.title]))
  const [topSlug, topPlays] =
    Object.entries(progress.plays).sort((a, b) => b[1] - a[1])[0] ?? []
  const bests = Object.entries(progress.bests)
    .map(([slug, best]) => ({ slug, best, title: titles[slug] ?? progress.stamps[slug]?.title ?? slug }))
    .sort((a, b) => a.title.localeCompare(b.title))
  const stats = [
    { label: 'Rounds started', value: progress.totalPlays.toLocaleString() },
    { label: 'Games tried', value: `${Object.keys(progress.stamps).length} / ${games.length}` },
    {
      label: 'Daily streak',
      value: `${streak.current} day${streak.current === 1 ? '' : 's'}`,
      hint: `Longest: ${streak.longest}`,
    },
    {
      label: 'Most played',
      value: topSlug ? (titles[topSlug] ?? progress.stamps[topSlug]?.title ?? topSlug) : '—',
      hint: topPlays ? `${topPlays} round${topPlays === 1 ? '' : 's'}` : undefined,
    },
  ]
  const week = weeklyRecap(progress.activities, new Date())
  const weekChange = week.plays - week.lastWeekPlays
  const history = [
    ...Object.entries(progress.days).map(([date, day]) => ({
      date,
      day,
      practice: false,
    })),
    ...Object.entries(progress.practiceDays).map(([date, day]) => ({
      date,
      day,
      practice: true,
    })),
  ].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || Number(a.practice) - Number(b.practice),
  )
  return (
    <div className={styles.passport}>
      <section className={styles.cover}>
        <BookOpen size={46} strokeWidth={1.5} aria-hidden="true" />
        <div>
          <h1>Game passport</h1>
          <p className={styles.coverProgress}>
            {Object.keys(progress.stamps).length} stamps collected · {progress.badges.length} of {BADGES.length} badges
          </p>
          <p className={styles.coverNote}>
            Play a game to collect its stamp. Your passport is saved in this browser.
          </p>
        </div>
        {progress.unavailable && (
          <p role="status" className={styles.coverNote}>Saving is unavailable. Progress may be lost when this page closes.</p>
        )}
      </section>
      <nav className={styles.jumpLinks} aria-label="Passport sections">
        <a href="#milestones">Milestone badges</a>
        <a href="#stamps">Game stamps</a>
        <a href="#daily-history">Daily history</a>
      </nav>
      <section aria-label="Your stats" className={styles.stats}>
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={styles.stat}
          >
            <p className="text-xs uppercase tracking-wider font-semibold text-stone-600">
              {stat.label}
            </p>
            <p className="text-2xl font-bold text-stone-900 mt-1 truncate" title={stat.value}>
              {stat.value}
            </p>
            {stat.hint && <p className="text-sm text-emerald-800">{stat.hint}</p>}
          </div>
        ))}
      </section>
      {progress.loaded && (week.plays > 0 || week.lastWeekPlays > 0) && (
        <section aria-labelledby="week-heading" className={styles.week}>
          <h2 id="week-heading" className="text-2xl font-bold text-stone-900">
            This week
          </h2>
          <p className="text-sm text-stone-600 mb-4">Since Monday {week.weekStart} (UTC)</p>
          {week.plays === 0 ? (
            <p className="text-stone-800">
              No rounds yet this week. Last week you started {week.lastWeekPlays}.{' '}
              <Link href="/daily" className="underline text-orange-900 hover:text-orange-800 font-medium">
                Start with today&apos;s daily
              </Link>
              .
            </p>
          ) : (
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <dt className="text-xs uppercase tracking-wider font-semibold text-stone-600">Rounds</dt>
                <dd className="text-2xl font-bold text-stone-900">{week.plays}</dd>
                <dd className="text-sm text-emerald-800">
                  {weekChange === 0
                    ? 'Same as last week'
                    : `${weekChange > 0 ? '+' : '−'}${Math.abs(weekChange)} vs last week`}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider font-semibold text-stone-600">Finished</dt>
                <dd className="text-2xl font-bold text-stone-900">{week.finished}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider font-semibold text-stone-600">Games</dt>
                <dd className="text-2xl font-bold text-stone-900">{week.games}</dd>
                {week.newGames > 0 && (
                  <dd className="text-sm text-emerald-800">{week.newGames} new to you</dd>
                )}
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider font-semibold text-stone-600">Favourite</dt>
                <dd className="text-2xl font-bold text-stone-900 truncate">
                  {week.top ? (
                    <Link href={`/games/${week.top.slug}`} className="hover:text-orange-900">
                      {titles[week.top.slug] ?? week.top.title}
                    </Link>
                  ) : (
                    '—'
                  )}
                </dd>
                {week.top && (
                  <dd className="text-sm text-emerald-800">
                    {week.top.plays} round{week.top.plays === 1 ? '' : 's'}
                  </dd>
                )}
              </div>
            </dl>
          )}
        </section>
      )}
      {bests.length > 0 && (
        <section>
          <h2 className={styles.sectionTitle}>Personal bests</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {bests.map(({ slug, best, title }) => (
              <li key={slug}>
                <Link
                  href={`/games/${slug}`}
                  className={styles.bestRow}
                >
                  <span className="font-semibold text-stone-900 truncate">{title}</span>
                  <span className="text-sm text-emerald-800 font-medium shrink-0">{best.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 id="milestones" className={styles.sectionTitle}>Milestone badges</h2>
        <div className={styles.badgeGrid}>
          {BADGES.map(([id, title, description]) => (
            <div
              key={id}
              className={styles.badge} data-earned={progress.badges.includes(id)}
            >
              <span className={styles.stampLabel}>
                <Award size={16} aria-hidden="true" /> {progress.badges.includes(id) ? 'Earned' : 'To discover'}
              </span>
              <h3 className="font-bold mt-1 text-base">{title}</h3>
              <p className="text-sm mt-1 leading-relaxed text-stone-600">{description}</p>
              {!progress.badges.includes(id) && progress.badgeProgress[id].value > 0 && (
                <>
                  <progress
                    className="mt-3 h-1.5 w-full accent-emerald-800"
                    value={progress.badgeProgress[id].value}
                    max={progress.badgeProgress[id].goal}
                    aria-label={`${title} progress`}
                  />
                  <p className="mt-1 text-xs text-emerald-800">
                    {progress.badgeProgress[id].value} / {progress.badgeProgress[id].goal}
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 id="stamps" className={styles.sectionTitle}>Game stamps</h2>
        <div className={styles.stampGrid}>
          {games.map((game) => (
            <Link
              key={game.slug}
              href={`/games/${game.slug}`}
              className={styles.stamp} data-earned={Boolean(progress.stamps[game.slug])}
            >
              <span className={styles.stampLabel}>
                <Stamp size={15} aria-hidden="true" /> {progress.stamps[game.slug] ? '✓ Stamped' : 'Try this game'}
              </span>
              <h3 className="font-bold mt-1 text-stone-900 group-hover:text-orange-900 transition-colors">{game.title}</h3>
              {progress.bests[game.slug] && (
                <p className="text-sm text-emerald-800 mt-1 font-medium">
                  Best: {progress.bests[game.slug].label}
                </p>
              )}
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 id="daily-history" className={styles.sectionTitle}>Daily history</h2>
        {!history.length ? (
          <p className="text-stone-700">
            Your first brew is waiting.{' '}
            <Link href="/daily" className="underline text-orange-900 hover:text-orange-800 font-medium">
              Play the daily challenge
            </Link>
            .
          </p>
        ) : (
          <div className="space-y-3">
            {history.map(({ date, day, practice }) => (
              <Link
                href={`/daily?date=${date}`}
                key={`${date}-${practice}`}
                className={styles.historyRow}
              >
                <p className="font-semibold text-stone-900 group-hover:text-orange-900 transition-colors">
                  {date} · {day.title}
                  {practice ? ' · Practice' : ''}
                </p>
                <p className="text-sm text-stone-600 mt-0.5">
                  {day.best?.label ?? 'No finished result yet'} · {day.attempts}{' '}
                  attempts
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
