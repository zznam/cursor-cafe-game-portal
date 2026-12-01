'use client'
import Link from 'next/link'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  BookOpen,
  CalendarDays,
  Grid2X2,
  Network,
  Fingerprint,
  Flower2,
  KeyRound,
  Link2,
  Route,
  ScanSearch,
} from 'lucide-react'
import { addMove, beginRun, useWordplay } from './wordplay-store'
import { WordplayBoard } from './wordplay-board'
import {
  correctionCards,
  customLadder,
  dailyCircuit,
  ladderWords,
  MODES,
  newRound,
  projectRun,
  routes,
  type Mode,
  type Puzzle,
  type WordRun,
} from '@/lib/wordplay'
import styles from '@/app/wordplay/arcade.module.css'

const icons = {
  ladder: Route,
  deduction: Fingerprint,
  wheel: Flower2,
  square: Grid2X2,
  groups: Network,
  cipher: KeyRound,
  grid: ScanSearch,
  domino: Link2,
}
const modeKeys = Object.keys(MODES) as Mode[]
const nameOf = (p: Puzzle) =>
  p.mode === 'review' ? 'Correction deck' : MODES[p.mode][0]
function count(n: number, noun: string) {
  return n + ' ' + noun + (n === 1 ? '' : 's')
}
function clock(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
function Elapsed({ from }: { from: number }) {
  const [tick, setTick] = useState(from)
  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <span>Elapsed {clock(tick - from)}</span>
}
function observeHash(change: () => void) {
  window.addEventListener('hashchange', change)
  return () => window.removeEventListener('hashchange', change)
}
const fragment = () => window.location.hash.slice(1),
  initial = () => ''
type Summary = ReturnType<typeof projectRun>
type RecordView = { run: WordRun; state: Summary }

function LadderWorkshop({
  onStart,
  from,
  to,
}: {
  onStart: (p: Puzzle) => void
  from?: string
  to?: string
}) {
  const [a, setA] = useState(from ?? 'COLD'),
    [b, setB] = useState(to ?? 'WARM')
  const [error, setError] = useState(''),
    [pair, setPair] = useState<[string, string]>(),
    [reveal, setReveal] = useState(false)
  const [link, setLink] = useState(''),
    [copied, setCopied] = useState(false)
  const options = useMemo(() => (pair ? routes(...pair) : null), [pair])
  function check() {
    try {
      const p = customLadder(a, b)
      setPair(p.pair)
      setReveal(false)
      setError('')
      setLink('')
      setCopied(false)
    } catch (e) {
      setPair(undefined)
      setLink('')
      setError((e as Error).message)
    }
  }
  function reset() {
    setPair(undefined)
    setLink('')
    setError('')
  }
  return (
    <section className={styles.panel}>
      <h2>Ladder workshop</h2>
      <p>
        Choose two four-letter words. Check the shortest distance, explore
        alternate routes, or send a playable challenge.
      </p>
      <form
        className={styles.controls}
        onSubmit={(e) => {
          e.preventDefault()
          check()
        }}
      >
        <label>
          Start word
          <input
            list="wordplay-bank"
            value={a}
            maxLength={4}
            onChange={(e) => {
              setA(e.target.value)
              reset()
            }}
          />
        </label>
        <label>
          Goal word
          <input
            list="wordplay-bank"
            value={b}
            maxLength={4}
            onChange={(e) => {
              setB(e.target.value)
              reset()
            }}
          />
        </label>
        <datalist id="wordplay-bank">
          {ladderWords.map((w) => (
            <option key={w} value={w} />
          ))}
        </datalist>
        <button className={styles.primary}>Check route</button>
      </form>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {pair && options?.length !== undefined && (
        <div className={styles.inset}>
          <h3>
            {pair[0]} to {pair[1]}
          </h3>
          <p>Shortest distance: {count(options.length, 'move')}.</p>
          <div className={styles.controls}>
            <button
              className={styles.primary}
              onClick={() => onStart(customLadder(...pair))}
            >
              Play this ladder
            </button>
            <button aria-expanded={reveal} onClick={() => setReveal(!reveal)}>
              {reveal ? 'Hide routes' : 'Explore shortest routes'}
            </button>
            <button
              onClick={async () => {
                const url = new URL('/wordplay', window.location.origin)
                url.searchParams.set('from', pair[0])
                url.searchParams.set('to', pair[1])
                setLink(url.href)
                try {
                  await navigator.clipboard.writeText(url.href)
                  setCopied(true)
                } catch {
                  setCopied(false)
                }
              }}
            >
              Share ladder
            </button>
          </div>
          {reveal && (
            <ol aria-label="Shortest routes" className={styles.routeList}>
              {options.paths.map((path) => (
                <li key={path.join('-')}>{path.join(' → ')}</li>
              ))}
            </ol>
          )}
          {reveal && options.paths.length === 8 && (
            <p>Showing the first eight shortest routes.</p>
          )}
          {link && (
            <label>
              {copied ? 'Copied ladder link' : 'Shareable ladder link'}
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
          )}
        </div>
      )}
    </section>
  )
}

function Replay({ record }: { record: RecordView }) {
  const [step, setStep] = useState(0),
    entry = record.state.history[step - 1]
  const p = record.run.puzzles[entry?.move.stage ?? 0],
    board = entry?.board ?? newRound(p),
    total = record.state.history.length
  return (
    <section className={styles.panel}>
      <h2>Replay · {record.run.title}</h2>
      <div className={styles.controls}>
        <button disabled={step === 0} onClick={() => setStep(step - 1)}>
          Previous move
        </button>
        <strong aria-live="polite">
          Move {step} of {total}
        </strong>
        <button disabled={step === total} onClick={() => setStep(step + 1)}>
          Next move
        </button>
      </div>
      <label>
        Replay position
        <input
          type="range"
          min={0}
          max={total}
          value={step}
          disabled={!total}
          onChange={(e) => setStep(Number(e.target.value))}
        />
      </label>
      {entry && (
        <p>
          {nameOf(p)} · {entry.move.input} ·{' '}
          {clock(entry.move.at - record.run.at)}
        </p>
      )}
      <WordplayBoard
        key={step}
        puzzle={p}
        board={board}
        onMove={() => {}}
        readOnly
      />
    </section>
  )
}

export function WordplayArcade({
  today,
  shared,
}: {
  today: string
  shared?: { from: string; to: string }
}) {
  const data = useWordplay(),
    hash = useSyncExternalStore(observeHash, fragment, initial)
  const [date, setDate] = useState(today),
    [utcToday, setUtcToday] = useState(today),
    [hard, setHard] = useState(false)
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [filter, setFilter] = useState('all')
  const focus = useRef<HTMLDivElement>(null),
    busy = useRef(false)
  const sharedPair = useMemo(() => {
    if (!shared) return null
    try {
      return { puzzle: customLadder(shared.from, shared.to) }
    } catch (e) {
      return { error: (e as Error).message }
    }
  }, [shared])
  useEffect(() => {
    if (hash) focus.current?.focus()
  }, [hash])
  useEffect(() => {
    const timer = setInterval(
      () => setUtcToday(new Date().toISOString().slice(0, 10)),
      30000,
    )
    return () => clearInterval(timer)
  }, [])
  const records = useMemo(() => {
    const grouped = new Map<string, typeof data.moves>()
    for (const m of data.moves) {
      const group = grouped.get(m.run) ?? []
      group.push(m)
      grouped.set(m.run, group)
    }
    return data.runs.map((run) => ({
      run,
      state: projectRun(run, grouped.get(run.id) ?? []),
    }))
  }, [data])
  const missed = useMemo(
    () =>
      records
        .filter((r) => r.state.status !== 'playing')
        .flatMap((r) => r.state.boards.flatMap((b) => b.missed)),
    [records],
  )
  const current = records.find(
    (r) => hash === 'run=' + r.run.id || hash === 'replay=' + r.run.id,
  )
  const active = current?.state.status === 'playing'
  const main = !hash || hash === 'arcade'
  function navigate(target: string) {
    setError('')
    // Native same-document navigation delivers hashchange to the round and replay views.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('#' + target)
  }
  function start(
    title: string,
    puzzles: Puzzle[],
    extra: Pick<WordRun, 'date' | 'ghost'> = {},
  ) {
    try {
      navigate('run=' + beginRun({ title, puzzles, ...extra }))
    } catch {
      setError('Could not open this puzzle. Try another board.')
    }
  }
  function startMode(mode: Mode) {
    const seed = records.filter(
      ({ run }) => run.puzzles.length === 1 && run.puzzles[0].mode === mode,
    ).length
    start(MODES[mode][0], [
      { mode, seed, ...(mode === 'deduction' ? { hard } : {}) },
    ])
  }
  function openDaily(day: string) {
    try {
      start('Daily circuit · ' + day, dailyCircuit(day, utcToday), {
        date: day,
      })
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function submit(value: string) {
    if (!current || busy.current) return
    const trigger = document.activeElement
    busy.current = true
    setPending(true)
    try {
      await addMove(
        current.run.id,
        current.state.stage,
        current.state.history.length,
        value,
      )
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      busy.current = false
      setPending(false)
      requestAnimationFrame(() => {
        if (
          document.activeElement === document.body &&
          trigger instanceof HTMLElement
        ) {
          if (trigger.isConnected && !trigger.matches(':disabled'))
            trigger.focus({ preventScroll: true })
          else focus.current?.focus({ preventScroll: true })
        }
      })
    }
  }
  const lineup = useMemo(() => {
    try {
      return dailyCircuit(date, utcToday).map(nameOf).join(' · ')
    } catch {
      return 'Choose a valid past or current date to see its boards.'
    }
  }, [date, utcToday])
  const ongoing = records.filter((r) => r.state.status === 'playing')
  const deck = correctionCards(
    missed,
    records.filter((r) => r.run.puzzles[0].mode === 'review').length,
  )
  return (
    <div className={styles.page}>
      <Link className={styles.back} href="/desk">
        Player desk
      </Link>
      <div className={styles.hero}>
        <div>
          <h1>Wordplay arcade</h1>
          <p>
            Eight word games for a café break. Play a single board or take on
            the daily circuit.
          </p>
        </div>
        <div className={styles.heroTiles} aria-hidden="true">
          {'WORD'.split('').map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
      </div>
      <nav className={styles.tabs} aria-label="Wordplay arcade">
        {[
          ['arcade', 'Play'],
          ['workshop', 'Ladder workshop'],
          ['study', 'Correction deck'],
          ['history', 'Round history'],
        ].map(([key, label]) => (
          <a
            key={key}
            href={'#' + key}
            onClick={() => setError('')}
            aria-current={
              key === hash || (key === 'arcade' && !hash) ? 'page' : undefined
            }
          >
            {label}
          </a>
        ))}
      </nav>
      <div ref={focus} tabIndex={-1} className={styles.content}>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {data.temporary && (
          <p role="status" className={styles.error}>
            Storage is unavailable. Your rounds can continue for this visit
            only.
          </p>
        )}
        {main && (
          <>
            {sharedPair?.puzzle && (
              <section className={styles.panel}>
                <h2>Shared ladder</h2>
                <p>{sharedPair.puzzle.pair!.join(' → ')}</p>
                <button
                  className={styles.primary}
                  onClick={() => start('Shared ladder', [sharedPair.puzzle!])}
                >
                  Play shared ladder
                </button>
              </section>
            )}
            {sharedPair?.error && (
              <p role="alert" className={styles.error}>
                {sharedPair.error}
              </p>
            )}
            {ongoing.length > 0 && (
              <section className={styles.panel}>
                <h2>Continue playing</h2>
                {ongoing.slice(0, 3).map((r) => (
                  <a
                    className={styles.row}
                    key={r.run.id}
                    href={'#run=' + r.run.id}
                  >
                    <strong>{r.run.title}</strong>
                    <span>
                      Resume · {count(r.state.history.length, 'move')}
                    </span>
                  </a>
                ))}
              </section>
            )}
            <section className={styles.daily}>
              <CalendarDays aria-hidden="true" />
              <div>
                <h2>Daily circuit</h2>
                <p>{lineup}</p>
              </div>
              <form
                className={styles.controls}
                onSubmit={(e) => {
                  e.preventDefault()
                  openDaily(date)
                }}
              >
                <label>
                  Circuit date (UTC)
                  <input
                    disabled={!data.loaded}
                    value={date}
                    max={utcToday}
                    type="date"
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <button disabled={!data.loaded} className={styles.primary}>
                  Start circuit
                </button>
              </form>
            </section>
            <div className={styles.modeGrid}>
              {modeKeys.map((mode) => {
                const Icon = icons[mode]
                return (
                  <section className={styles.mode} key={mode}>
                    <Icon aria-hidden="true" />
                    <h2>{MODES[mode][0]}</h2>
                    <p>{MODES[mode][1]}</p>
                    {mode === 'deduction' && (
                      <label className={styles.check}>
                        <input
                          type="checkbox"
                          disabled={!data.loaded}
                          checked={hard}
                          onChange={(e) => setHard(e.target.checked)}
                        />
                        Evidence-only guesses
                      </label>
                    )}
                    <button
                      disabled={!data.loaded}
                      onClick={() => startMode(mode)}
                    >
                      Play {MODES[mode][0]}
                    </button>
                  </section>
                )
              })}
            </div>
          </>
        )}
        {hash === 'workshop' && (
          <LadderWorkshop
            from={shared?.from}
            to={shared?.to}
            onStart={(p) => start('Custom ladder', [p])}
          />
        )}
        {hash === 'study' && (
          <section className={styles.panel}>
            <BookOpen aria-hidden="true" />
            <h2>Correction deck</h2>
            <p>
              Practice clues missed in finished boards. Starter cards fill any
              open spots in the three-card deck.
            </p>
            <p>
              {count(new Set(missed.map((c) => c.clue)).size, 'personal clue')}{' '}
              available
            </p>
            <button
              className={styles.primary}
              onClick={() =>
                start('Correction deck', [
                  { mode: 'review', seed: 0, cards: deck },
                ])
              }
            >
              Study three clues
            </button>
          </section>
        )}
        {hash === 'history' && (
          <section className={styles.panel}>
            <h2>Round history</h2>
            <label>
              Show rounds
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {['all', 'playing', 'won', 'lost'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {records
              .filter((r) => filter === 'all' || r.state.status === filter)
              .map((r) => (
                <a
                  className={styles.row}
                  key={r.run.id}
                  href={'#run=' + r.run.id}
                >
                  <strong>{r.run.title}</strong>
                  <span>
                    {new Date(r.run.at).toLocaleString()} · {r.state.status} ·{' '}
                    {count(r.state.history.length, 'move')}
                  </span>
                </a>
              ))}
            {!records.some(
              (r) => filter === 'all' || r.state.status === filter,
            ) && <p>No matching rounds yet.</p>}
          </section>
        )}
        {hash.startsWith('run=') && current && (
          <section className={styles.panel}>
            <div className={styles.line}>
              <span className={styles.kicker}>{current.run.title}</span>
              {active ? (
                <Elapsed from={current.run.at} />
              ) : (
                <span>{clock(current.state.splits.at(-1) ?? 0)}</span>
              )}
            </div>
            {current.run.puzzles.length > 1 && (
              <p>
                Board{' '}
                {Math.min(current.state.stage + 1, current.run.puzzles.length)}{' '}
                of {current.run.puzzles.length} · {current.state.stage} solved
              </p>
            )}
            {active ? (
              <>
                {current.run.ghost && (
                  <p>
                    Ghost pace ·{' '}
                    {current.state.splits.length === 0
                      ? 'Play the first move to compare.'
                      : current.state.splits.length > current.run.ghost.length
                        ? 'Your ghost had already finished at this move.'
                        : `${clock(Math.abs(current.state.splits.at(-1)! - current.run.ghost[current.state.splits.length - 1]))} ${current.state.splits.at(-1)! <= current.run.ghost[current.state.splits.length - 1] ? 'ahead of' : 'behind'} your ghost at move ${current.state.splits.length}.`}
                  </p>
                )}
                <fieldset
                  disabled={pending}
                  aria-busy={pending}
                  aria-label="Board controls"
                  className={styles.boardControls}
                >
                  <WordplayBoard
                    key={current.run.id + ':' + current.state.stage}
                    puzzle={current.run.puzzles[current.state.stage]}
                    board={current.state.boards[current.state.stage]}
                    onMove={(v) => void submit(v)}
                  />
                </fieldset>
              </>
            ) : (
              <>
                <h2>
                  {current.state.status === 'won'
                    ? 'Round complete'
                    : 'Round finished'}
                </h2>
                <p>
                  {current.state.stage} of{' '}
                  {count(current.run.puzzles.length, 'board')} solved in{' '}
                  {count(current.state.history.length, 'move')}.
                </p>
                {current.run.ghost && (
                  <p>
                    Final ghost comparison · you{' '}
                    {clock(current.state.splits.at(-1) ?? 0)}, ghost{' '}
                    {clock(current.run.ghost.at(-1) ?? 0)}.
                  </p>
                )}
                <WordplayBoard
                  puzzle={
                    current.run.puzzles.at(
                      Math.min(
                        current.state.stage,
                        current.run.puzzles.length - 1,
                      ),
                    )!
                  }
                  board={
                    current.state.boards[
                      Math.min(
                        current.state.stage,
                        current.run.puzzles.length - 1,
                      )
                    ]
                  }
                  onMove={() => {}}
                  readOnly
                />
                <div className={styles.controls}>
                  {current.state.status === 'won' && (
                    <button
                      className={styles.primary}
                      onClick={() =>
                        start(current.run.title, current.run.puzzles, {
                          date: current.run.date,
                          ghost: current.state.splits,
                        })
                      }
                    >
                      Race this ghost
                    </button>
                  )}
                  <button
                    onClick={() =>
                      start(current.run.title, current.run.puzzles, {
                        date: current.run.date,
                      })
                    }
                  >
                    Play a rematch
                  </button>
                </div>
              </>
            )}
            {current.state.history.length > 0 && (
              <button onClick={() => navigate('replay=' + current.run.id)}>
                Replay moves
              </button>
            )}
          </section>
        )}
        {hash.startsWith('replay=') && current && (
          <Replay key={current.run.id} record={current} />
        )}
        {(hash.startsWith('run=') || hash.startsWith('replay=')) &&
          data.loaded &&
          !current && (
            <p className={styles.panel}>
              This personal round is unavailable in this browser. Choose Play to
              start a new round.
            </p>
          )}
      </div>
    </div>
  )
}
