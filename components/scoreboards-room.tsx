import { supportsLeaderboard } from '@/lib/game-score'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Trophy } from 'lucide-react'
import {
  maxRecordsPage,
  recordsPageSize,
  roomLink,
  roomQuery,
  weekOf,
  type RoomFilters,
  type RoomView,
} from '@/lib/scoreboards'
import type { Dataset, RoomData, RoomSummary } from '@/lib/scoreboards-queries'
import { RecordsTable, number } from './scoreboards-table'
import s from './scoreboards.module.css'

const copy: Record<Dataset, [string, string]> = {
  hall: [
    'Cabinet records',
    'Explore every cabinet, its leading score and the names competing for it.',
  ],
  ladder: [
    'Best scores',
    'Each public name holds one place per cabinet. Equal scores share the same rank.',
  ],
  attempts: [
    'Submission feed',
    'Every public score submission, most recent first.',
  ],
  records: [
    'Cabinet record history',
    'The opening score and every strictly higher cabinet record in this period.',
  ],
  names: [
    'Public name directory',
    'Search the names people have used on public submissions.',
  ],
  profile: [
    'Cabinet scorecard',
    'Compare this name’s best scores and placements across cabinets.',
  ],
  improvements: [
    'Personal best history',
    'Every time this name set a higher score on a cabinet in this period.',
  ],
  rivals: [
    'Head-to-head',
    'Compare the best scores of two public names on the cabinets they both played.',
  ],
  medals: [
    'Medal standings',
    'Each cabinet awards gold, silver and bronze by rank. Tied names share a medal.',
  ],
  races: [
    'Closest races',
    'Find leads within reach. Cabinets with two or more names are ordered by the gap between their top two names, as a share of the leading score.',
  ],
}
const nav: [RoomView, string][] = [
  ['hall', 'Cabinets'],
  ['names', 'Find a name'],
  ['rivals', 'Head-to-head'],
  ['medals', 'Medals'],
  ['races', 'Closest races'],
]
function Hidden({ f, omit = [] }: { f: RoomFilters; omit?: string[] }) {
  return (
    <>
      {Array.from(roomQuery(f).entries())
        .filter(([k]) => !omit.includes(k))
        .map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}
    </>
  )
}
function Stats({ summary, f }: { summary: RoomSummary; f: RoomFilters }) {
  const data = [
    ['Minimum', summary.low],
    ['Lower quartile', summary.quartile],
    ['Median', summary.median],
    ['Upper quartile', summary.upper],
    ['Maximum', summary.high],
  ] as const
  return (
    <div className={s.insights}>
      <section className={s.panel} aria-labelledby="spread">
        <h2 id="spread">Score distribution</h2>
        <p>
          Nearest-rank quartiles · {number(summary.field)} names ·{' '}
          {number(summary.attempts)} submissions
        </p>
        {summary.field > 0 ? (
          <dl className={s.stats}>
            {data.map(([key, n]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{n === null ? '—' : number(n)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>The first score will open this cabinet’s record book.</p>
        )}
      </section>
      <section className={s.panel} aria-labelledby="placement">
        <h2 id="placement">Place a target score</h2>
        <form action="/scoreboards#placement" className={s.form}>
          <Hidden f={f} omit={['score']} />
          <label>
            Target score
            <input
              name="score"
              type="number"
              min="0"
              max={Number.MAX_SAFE_INTEGER}
              step="1"
              defaultValue={f.score}
              required
            />
          </label>
          <button>Check placement</button>
        </form>
        {f.score !== '' && (
          <p className={s.result}>
            <strong>
              {number(Number(f.score))} would place #{summary.higher + 1}.
            </strong>{' '}
            {summary.equal} existing{' '}
            {summary.equal === 1 ? 'name matches' : 'names match'} that score.{' '}
            {summary.field > 0
              ? `Ahead of ${Math.round((100 * summary.lower) / summary.field)}% of this field.`
              : 'This cabinet has an open record.'}
            {summary.next_score !== null &&
              ' Next score to match: ' + number(summary.next_score) + '.'}
          </p>
        )}
      </section>
    </div>
  )
}
export function ScoreboardsRoom({
  f,
  data,
  now,
}: {
  f: RoomFilters
  data: RoomData
  now: Date
}) {
  const { result } = data
  const [heading, description] = copy[data.kind]
  const cabinet = f.view === 'cabinet',
    profile = f.view === 'profile',
    vs = f.view === 'rivals'
  const active = profile ? 'names' : cabinet ? 'hall' : f.view
  const current = weekOf(now)
  const pages = Math.min(
    maxRecordsPage,
    Math.ceil(result.total / recordsPageSize),
  )
  const rows = result.rows.length
  const noRows =
    f.page > 1
      ? 'No rows on this page.'
      : vs && f.name === f.rival && f.name
        ? 'Choose two different public names.'
        : vs && (!f.name || !f.rival)
          ? 'Enter two public names to compare their shared cabinets.'
          : vs
            ? 'These names have no scored cabinets in common for these filters.'
            : f.view === 'names'
              ? 'No public names match this search.'
              : f.view === 'hall'
                ? 'No cabinets match these filters.'
                : cabinet && !result.summary
                  ? supportsLeaderboard(f.game)
                    ? 'This cabinet could not be found with these filters.'
                    : 'This game does not publish scores to the public standings.'
                  : 'No public scores match these filters yet.'
  return (
    <div className={s.room}>
      <header className={s.hero}>
        <div>
          <Link prefetch={false} href="/desk" className={s.back}>
            <ArrowLeft size={14} /> Player desk
          </Link>
          <h1>Arcade scoreboards</h1>
          <p>
            Public records, weekly standings and rival scores from across the
            café.
          </p>
        </div>
        <Trophy size={59} strokeWidth={1.35} aria-hidden="true" />
      </header>
      <nav aria-label="Scoreboard rooms" className={s.nav}>
        {nav.map(([view, label]) => (
          <Link
            prefetch={false}
            key={view}
            aria-current={active === view ? 'page' : undefined}
            href={roomLink(f, { view, section: 'ladder' })}
          >
            {label}
          </Link>
        ))}
      </nav>
      <details className={s.filterBox}>
        <summary>
          Record filters{' '}
          <span>
            {f.window === 'week' ? 'Week of ' + f.week : 'All time'} ·{' '}
            {f.category || 'All categories'}
          </span>
        </summary>
        <form
          action="/scoreboards"
          className={s.filters}
          key={roomQuery(f).toString()}
        >
          <Hidden f={f} omit={['category', 'window', 'week']} />
          <label>
            Record period
            <select name="window" defaultValue={f.window}>
              <option value="all">All time</option>
              <option value="week">Calendar week (UTC)</option>
            </select>
          </label>
          <label>
            Week containing
            <input
              name="week"
              type="date"
              min="1970-01-05"
              max={now.toISOString().slice(0, 10)}
              defaultValue={f.week}
            />
          </label>
          <label>
            Category
            <select name="category" defaultValue={f.category}>
              <option value="">All categories</option>
              {f.category && !result.categories.includes(f.category) && (
                <option>{f.category}</option>
              )}
              {result.categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <button>Apply filters</button>
        </form>
      </details>
      <div className={s.heading}>
        <div>
          <span className={s.kicker}>
            {f.window === 'week'
              ? 'Week of ' + f.week + ' · UTC'
              : 'All-time records'}
          </span>
          <h2>
            {cabinet
              ? (result.summary?.title ?? 'Cabinet scorebook')
              : profile
                ? f.name || 'Public scorecard'
                : heading}
          </h2>
          {(cabinet || profile) && (
            <nav className={s.subnav} aria-label="Record views">
              {(cabinet
                ? ([
                    ['ladder', 'Rankings'],
                    ['attempts', 'Submissions'],
                    ['history', 'Record history'],
                  ] as const)
                : ([
                    ['ladder', 'Scorecard'],
                    ['history', 'Personal best history'],
                  ] as const)
              ).map(([section, label]) => (
                <Link
                  prefetch={false}
                  key={section}
                  aria-current={section === f.section ? 'page' : undefined}
                  href={roomLink(f, { section })}
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        {cabinet && result.summary && (
          <Link
            className={s.action}
            prefetch={false}
            href={'/games/' + result.summary.slug}
          >
            Play this cabinet <ArrowRight size={15} />
          </Link>
        )}
        {profile && f.name && (
          <Link
            className={s.action}
            prefetch={false}
            href={roomLink(f, { view: 'rivals', rival: '' })}
          >
            Compare a rival <ArrowRight size={15} />
          </Link>
        )}
      </div>
      {f.window === 'week' && f.week !== current && (
        <p className={s.context}>
          Archived week ·{' '}
          <Link prefetch={false} href={roomLink(f, { week: current })}>
            Return to this week
          </Link>
        </p>
      )}

      {f.view === 'names' && (
        <form action="/scoreboards" className={s.form}>
          <Hidden f={f} omit={['q']} />
          <label>
            Find public names
            <input name="q" type="search" maxLength={30} defaultValue={f.q} />
          </label>
          <button>Find names</button>
        </form>
      )}
      {vs && (
        <form action="/scoreboards" className={s.form}>
          <Hidden f={f} omit={['name', 'rival']} />
          <label>
            First public name
            <input name="name" maxLength={30} defaultValue={f.name} required />
          </label>
          <label>
            Rival name
            <input
              name="rival"
              maxLength={30}
              defaultValue={f.rival}
              required
            />
          </label>
          <button>Compare names</button>
        </form>
      )}
      <section className={s.book} aria-label={heading}>
        {(cabinet || profile) && <h3>{heading}</h3>}
        <p>{description}</p>
        {vs && result.matchup && result.total > 0 && (
          <p className={s.match}>
            <strong>{f.name}</strong> · {number(result.matchup.wins)}{' '}
            {result.matchup.wins === 1 ? 'win' : 'wins'} ·{' '}
            {number(result.matchup.draws)}{' '}
            {result.matchup.draws === 1 ? 'tie' : 'ties'} ·{' '}
            {number(result.matchup.losses)}{' '}
            {result.matchup.losses === 1 ? 'loss' : 'losses'}
          </p>
        )}
        {rows ? (
          <RecordsTable f={f} data={data} label={heading + ' table'} />
        ) : (
          <p className={s.empty}>
            {noRows}{' '}
            {cabinet && !result.summary && (
              <Link href={roomLink(f, { view: 'hall', category: '' })}>
                Browse ranked cabinets
              </Link>
            )}
          </p>
        )}
        {(result.total > recordsPageSize || f.page > 1) && (
          <nav className={s.pager} aria-label="Record pages">
            {f.page > 1 && (
              <Link
                prefetch={false}
                href={roomLink(f, {
                  page: Math.min(f.page - 1, Math.max(1, pages)),
                })}
              >
                Previous page
              </Link>
            )}
            <span>
              Page {f.page} · {number(result.total)} rows
            </span>
            {f.page < pages && (
              <Link prefetch={false} href={roomLink(f, { page: f.page + 1 })}>
                Next page
              </Link>
            )}
          </nav>
        )}
      </section>
      {cabinet && result.summary && <Stats summary={result.summary} f={f} />}
      <p className={s.note}>
        Standings group identical, case-sensitive public display names. Anyone
        can submit under the same name.
      </p>
    </div>
  )
}
