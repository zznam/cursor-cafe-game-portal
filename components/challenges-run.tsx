'use client'
import Link from 'next/link'
import { dailyChallenge } from '@/lib/daily'
import {
  describeStage,
  type ChallengeGame,
  type Run,
  type Verdict,
} from '@/lib/challenges'
import styles from '@/app/challenges/studio.module.css'

export function duration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

export function ChallengeRun({
  run,
  verdict,
  games,
  now,
  onRepeat,
  onRetire,
  onEdit,
}: {
  run: Run
  verdict: Verdict
  games: ChallengeGame[]
  now: number
  onRepeat: (first: number, ghost?: number[]) => void
  onRetire: () => void
  onEdit: () => void
}) {
  const index = verdict.index
  const current = run.plan.stages[index]
  const active = verdict.status === 'active'
  const lastAttemptOpen = active && run.plan.attempts === verdict.attempts
  const gameNames = new Map(games.map((g) => [g.slug, g.title]))
  let nextGames = current
    ? games.filter((g) => current.games.includes(g.slug))
    : []
  if (current?.rule === 'categories')
    nextGames = nextGames.filter((g) => !verdict.genres.includes(g.category))
  if (current?.rule === 'discover')
    nextGames = nextGames.filter((g) => !verdict.visited.includes(g.slug))
  const goal = current?.rule === 'bank' ? current.target : (current?.count ?? 0)
  return (
    <section className={styles.card} aria-labelledby="run-title">
      <div className={styles.topline}>
        <span className={styles.kicker}>Personal run</span>
        <strong>{verdict.status}</strong>
      </div>
      <h2 id="run-title">{run.plan.title}</h2>
      <p>
        {verdict.splits.length} of {run.plan.stages.length - run.first} stages
        cleared · {verdict.attempts}{' '}
        {run.plan.attempts ? `of ${run.plan.attempts} ` : ''}attempts used
      </p>
      {run.first > 0 && <p>Checkpoint run from stage {run.first + 1}.</p>}
      {active && now > 0 && Number.isFinite(verdict.deadline) && (
        <p>Time remaining: {duration(verdict.deadline - now)}</p>
      )}
      {verdict.status === 'completed' && (
        <p className={styles.result}>
          Completed in {duration(verdict.splits.at(-1) ?? 0)}.
        </p>
      )}
      {active && current && (
        <div className={styles.current}>
          <span className={styles.kicker}>
            Stage {index + 1} of {run.plan.stages.length}
          </span>
          <h3>{describeStage(current, games)}</h3>
          <progress
            aria-label="Stage progress"
            max={goal}
            value={Math.min(goal, verdict.value)}
          />
          <p>
            {verdict.value} / {goal}
            {current.rule === 'best' &&
              (run.bests[current.games[0]]
                ? ` · Starting best: ${run.bests[current.games[0]].label}`
                : ' · Your first finish sets the record.')}
          </p>
          {verdict.lastResult && <p>Latest finish: {verdict.lastResult}</p>}
          {lastAttemptOpen ? (
            <div>
              <p>
                Your final attempt is still open. Finish it in the game tab. If
                you left the game, retire this run and retry from a fresh
                attempt.
              </p>
            </div>
          ) : current.rule === 'daily' ? (
            current.games.includes(
              dailyChallenge(undefined, new Date(now || run.started)).slug,
            ) ? (
              <Link className={styles.primary} href="/daily">
                Play today’s Daily Brew
              </Link>
            ) : (
              <p>Return when a selected game is the current Daily Brew.</p>
            )
          ) : (
            <div className={styles.controls}>
              {nextGames.map((g) => (
                <Link key={g.slug} href={`/games/${g.slug}`}>
                  Play {g.title}
                </Link>
              ))}
              {!nextGames.length && (
                <p>
                  No eligible games remain. Build a revised route to change this
                  stage.
                </p>
              )}
            </div>
          )}
          <p className={styles.hint}>
            Return to Challenge Studio after playing. Only new rounds from this
            browser count.
          </p>
        </div>
      )}
      <h3>Checkpoint log</h3>
      <ol className={styles.stageList}>
        {run.plan.stages.map((s, i) => {
          const split = verdict.splits[i - run.first]
          const ghost = run.ghost?.[i - run.first]
          return (
            <li key={i}>
              <strong>
                {i + 1}. {describeStage(s, games)}
              </strong>
              <p>
                {s.games.length > 3
                  ? `${s.games.length} eligible games`
                  : s.games
                      .map((slug) => gameNames.get(slug) ?? slug)
                      .join(' · ')}
              </p>
              {i < run.first ? (
                <p>Before this checkpoint run</p>
              ) : split !== undefined ? (
                <p>
                  Cleared at {duration(split)}
                  {ghost !== undefined &&
                    ` · ${split === ghost ? 'Matched ghost' : `${duration(Math.abs(ghost - split))} ${split < ghost ? 'ahead of' : 'behind'} ghost`}`}
                </p>
              ) : (
                <p>
                  {active && i === index ? 'Current stage' : 'Not cleared'}
                  {ghost !== undefined && ` · Ghost split ${duration(ghost)}`}
                </p>
              )}
              {i > run.first && i <= index && (
                <button onClick={() => onRepeat(i)}>
                  Fork from stage {i + 1}
                </button>
              )}
            </li>
          )
        })}
      </ol>
      <div className={styles.controls}>
        {!active && (
          <button
            className={styles.primary}
            onClick={() => onRepeat(run.first)}
          >
            Retry this run
          </button>
        )}
        {verdict.status === 'completed' && (
          <button onClick={() => onRepeat(run.first, verdict.splits)}>
            Race this ghost
          </button>
        )}
        <button onClick={onEdit}>Edit a copy</button>
        {active && <button onClick={onRetire}>Retire run</button>}
      </div>
    </section>
  )
}
