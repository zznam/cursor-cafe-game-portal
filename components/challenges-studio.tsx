'use client'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { Flag } from 'lucide-react'
import { usePassport } from '@/hooks/use-passport'
import {
  archiveRoute,
  budgetRoute,
  houseRoutes,
  trainingRoute,
} from '@/lib/challenges-routes'
import {
  createRun,
  describeStage,
  importPlan,
  judgeRun,
  sharePlan,
  type ChallengeGame,
  type Plan,
} from '@/lib/challenges'
import { ChallengeBuilder } from './challenges-builder'
import { ChallengeRun, duration } from './challenges-run'
import { retireRun, storeRun, useChallengeRuns } from './challenges-store'
import styles from '@/app/challenges/studio.module.css'

function listenToHash(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}
const getHash = () => window.location.hash.slice(1)
const noHash = () => ''
function go(fragment: string) {
  window.location.hash = fragment
}
const TABS = ['routes', 'build', 'generate', 'history'] as const
export function ChallengeStudio({ games }: { games: ChallengeGame[] }) {
  const { activities, loaded } = usePassport()
  const store = useChallengeRuns()
  const hash = useSyncExternalStore(listenToHash, getHash, noHash)
  const [now, setNow] = useState(0),
    [error, setError] = useState('')
  const [code, setCode] = useState(''),
    [date, setDate] = useState('')
  const [minutes, setMinutes] = useState(10),
    [genre, setGenre] = useState(''),
    [touchOnly, setTouchOnly] = useState(false)
  const [copied, setCopied] = useState(false),
    [manual, setManual] = useState(false)
  const [historyFilter, setHistoryFilter] = useState('all')
  const content = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (hash) content.current?.focus()
  }, [hash])
  const tab = TABS.find((t) => t === hash) ?? 'routes'
  const today = now ? new Date(now).toISOString().slice(0, 10) : ''
  useEffect(() => {
    const init = window.setTimeout(() => setNow(Date.now()), 0)
    const ticker = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(init)
      window.clearInterval(ticker)
    }
  }, [])
  const routes = useMemo(() => houseRoutes(games), [games])
  const selected = store.runs.find((run) => hash === 'run=' + run.id)
  // A second-by-second countdown only needs to rejudge history when evidence,
  // a run deadline, a retirement or the UTC calendar day actually changes.
  const boundaries = useMemo(() => {
    const times = activities.map((entry) => Date.parse(entry.at))
    for (const r of store.runs) {
      times.push(r.started)
      if (r.plan.minutes) times.push(r.started + r.plan.minutes * 60000)
    }
    return times.concat([...store.stops.values()]).sort((a, b) => a - b)
  }, [activities, store])
  const evidenceTime = Math.max(
    Math.floor(now / 86400000) * 86400000,
    boundaries.findLast((time) => time <= now) ?? 0,
  )
  const records = useMemo(
    () =>
      store.runs.map((run) => ({
        run,
        verdict: judgeRun(
          run,
          activities,
          evidenceTime,
          store.stops.get(run.id),
        ),
      })),
    [store, activities, evidenceTime],
  )
  const selectedRecord = records.find((row) => row.run === selected)
  const imported = useMemo(() => {
    const encoded = hash.startsWith('route=')
      ? hash.slice(6)
      : hash.startsWith('edit=')
        ? hash.slice(5)
        : null
    if (encoded === null) return {}
    try {
      return { design: importPlan(encoded, games) }
    } catch (e) {
      return { error: (e as Error).message }
    }
  }, [hash, games])
  function navigate(target: string) {
    setError('')
    setCopied(false)
    setManual(false)
    go(target)
  }
  function preview(design: Plan) {
    navigate('route=' + sharePlan(design))
  }
  function start(design: Plan, first = 0, ghost?: number[]) {
    try {
      const run = createRun(design, games, activities, first, ghost)
      storeRun(run)
      navigate('run=' + run.id)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  function generate(produce: () => Plan) {
    try {
      preview(produce())
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const active = records.filter((row) => row.verdict.status === 'active')
  const latestFinish = records
    .filter((row) => row.verdict.status === 'completed')
    .sort(
      (a, b) =>
        b.run.started +
        (b.verdict.splits.at(-1) ?? 0) -
        (a.run.started + (a.verdict.splits.at(-1) ?? 0)),
    )[0]
  const design = imported.design
  const showCatalog =
    !design && !imported.error && !hash.startsWith('run=') && tab === 'routes'
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <Flag aria-hidden="true" size={34} />
        <div>
          <h1>Challenge Studio</h1>
          <p>
            Build a route through the arcade and clear each stage by playing.
          </p>
        </div>
      </header>
      <nav className={styles.tabs} aria-label="Challenge Studio">
        {TABS.map((t, i) => (
          <a
            key={t}
            href={'#' + t}
            onClick={() => {
              setError('')
              setManual(false)
              setCopied(false)
            }}
            aria-current={
              hash === t || (!hash && t === 'routes') ? 'page' : undefined
            }
          >
            {
              [
                'House routes',
                'Route builder',
                'Route generator',
                'Run history',
              ][i]
            }
          </a>
        ))}
      </nav>
      <div className={styles.content} ref={content} tabIndex={-1}>
        {!store.available && (
          <p role="alert" className={styles.error}>
            Browser storage is unavailable. You can still design and share
            routes.
          </p>
        )}
        {(error || imported.error) && (
          <p role="alert" className={styles.error}>
            {error || imported.error}
          </p>
        )}
        {showCatalog && (
          <>
            {active.length > 0 && (
              <section className={styles.card}>
                <h2>Continue a run</h2>
                {active.map(({ run, verdict }) => (
                  <a
                    key={run.id}
                    className={styles.row}
                    href={'#run=' + run.id}
                  >
                    <strong>{run.plan.title}</strong>
                    <span>
                      Stage {verdict.index + 1} of {run.plan.stages.length}
                    </span>
                  </a>
                ))}
              </section>
            )}
            {latestFinish && (
              <section className={styles.card}>
                <h2>Latest finish</h2>
                <a className={styles.row} href={'#run=' + latestFinish.run.id}>
                  <strong>{latestFinish.run.plan.title}</strong>
                  <span>Review splits and race your ghost</span>
                </a>
              </section>
            )}
            <section>
              <h2>House routes</h2>
              <div className={styles.grid}>
                {routes.map(({ design, description }) => (
                  <article className={styles.card} key={design.title}>
                    <span className={styles.kicker}>
                      {design.stages.length}{' '}
                      {design.stages.length === 1 ? 'stage' : 'stages'}
                    </span>
                    <h3>{design.title}</h3>
                    <p>{description}</p>
                    <button onClick={() => preview(design)}>
                      Preview {design.title}
                    </button>
                  </article>
                ))}
              </div>
              {!routes.length && (
                <p>No house routes are available for this catalog.</p>
              )}
            </section>
            <div className={styles.grid}>
              <section className={styles.card}>
                <h2>Date archive</h2>
                <p>
                  Each UTC date has a three-stop route. Play past routes at your
                  own pace.
                </p>
                <label>
                  Archive date
                  <input
                    type="date"
                    max={today || undefined}
                    value={date || today}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <button
                  disabled={!today}
                  onClick={() =>
                    generate(() => archiveRoute(date || today, games, today))
                  }
                >
                  Open dated route
                </button>
              </section>
              <section className={styles.card}>
                <h2>Import a route</h2>
                <p>
                  Preview a shared blueprint before starting a personal run.
                </p>
                <label>
                  Challenge link or code
                  <textarea
                    rows={2}
                    maxLength={50000}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </label>
                <button onClick={() => generate(() => importPlan(code, games))}>
                  Import blueprint
                </button>
              </section>
            </div>
          </>
        )}
        {(tab === 'build' || (hash.startsWith('edit=') && design)) && (
          <ChallengeBuilder
            key={hash}
            games={games}
            initial={design}
            onUse={preview}
          />
        )}
        {tab === 'generate' && (
          <div className={styles.grid}>
            <section className={styles.card}>
              <h2>Plan a break</h2>
              <p>Fit complete estimated sessions into your time budget.</p>
              <label>
                Available minutes
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={minutes || ''}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                />
              </label>
              <label>
                Genre
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                >
                  <option value="">Any genre</option>
                  {[...new Set(games.map((g) => g.category))]
                    .sort()
                    .map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                </select>
              </label>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={touchOnly}
                  onChange={(e) => setTouchOnly(e.target.checked)}
                />
                Touch-friendly only
              </label>
              <button
                onClick={() =>
                  generate(() => budgetRoute(games, minutes, genre, touchOnly))
                }
              >
                Generate break route
              </button>
            </section>
            <section className={styles.card}>
              <h2>Personal training</h2>
              <p>
                Build a route from your least-played games, with a different
                genre at each stop.
              </p>
              <button
                disabled={!loaded}
                onClick={() => generate(() => trainingRoute(games, activities))}
              >
                Generate training route
              </button>
            </section>
          </div>
        )}
        {tab === 'history' && (
          <section className={styles.card}>
            <h2>Run history</h2>
            <label>
              Show runs
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
              >
                {[
                  'all',
                  'active',
                  'completed',
                  'expired',
                  'out of attempts',
                  'retired',
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {!records.some(
              ({ verdict }) =>
                historyFilter === 'all' || historyFilter === verdict.status,
            ) && (
              <p>No matching runs. Start a house route or build your own.</p>
            )}
            {records
              .filter(
                ({ verdict }) =>
                  historyFilter === 'all' || historyFilter === verdict.status,
              )
              .map(({ run, verdict }) => (
                <a className={styles.row} key={run.id} href={'#run=' + run.id}>
                  <strong>{run.plan.title}</strong>
                  <span>
                    {new Date(run.started).toLocaleString()} · {verdict.status}
                    {verdict.status === 'completed' &&
                      ` · ${duration(verdict.splits.at(-1) ?? 0)}`}
                  </span>
                </a>
              ))}
          </section>
        )}
        {hash.startsWith('route=') && design && (
          <section className={styles.card}>
            <span className={styles.kicker}>Route preview</span>
            <h2>{design.title}</h2>
            <p>
              {design.stages.length} stages ·{' '}
              {design.minutes
                ? `${design.minutes}-minute limit`
                : 'No time limit'}{' '}
              ·{' '}
              {design.attempts
                ? `${design.attempts} attempts total`
                : 'Unlimited attempts'}
            </p>
            <ol className={styles.stageList}>
              {design.stages.map((s, i) => (
                <li key={i}>
                  <strong>
                    {i + 1}. {describeStage(s, games)}
                  </strong>
                  <p>
                    {games
                      .filter((g) => s.games.includes(g.slug))
                      .map((g) => g.title)
                      .join(' · ')}
                  </p>
                </li>
              ))}
            </ol>
            <div className={styles.controls}>
              <button
                className={styles.primary}
                disabled={!loaded || !store.loaded || !store.available}
                onClick={() => start(design)}
              >
                Start personal run
              </button>
              <button onClick={() => navigate('edit=' + sharePlan(design))}>
                Edit blueprint
              </button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href)
                    setCopied(true)
                  } catch {
                    setManual(true)
                  }
                }}
              >
                {copied ? 'Link copied' : 'Copy challenge link'}
              </button>
            </div>
            {manual && (
              <label>
                Copy challenge link
                <input
                  readOnly
                  value={window.location.href}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            )}
          </section>
        )}
        {selectedRecord && (
          <ChallengeRun
            run={selectedRecord.run}
            verdict={selectedRecord.verdict}
            games={games}
            now={now}
            onRepeat={(first, ghost) =>
              start(selectedRecord.run.plan, first, ghost)
            }
            onEdit={() =>
              navigate('edit=' + sharePlan(selectedRecord.run.plan))
            }
            onRetire={() => {
              try {
                retireRun(selectedRecord.run.id)
                setError('')
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          />
        )}
        {hash.startsWith('run=') && store.loaded && !selected && (
          <p className={styles.card}>
            This personal run is unavailable in this browser. Open a shared
            blueprint to start your own.
          </p>
        )}
      </div>
    </div>
  )
}
