'use client'
import { useState } from 'react'
import { CAFE_GAMES } from '@/lib/daily'
import {
  canScore,
  describeStage,
  MAX_STAGE_GAMES,
  plan,
  RULES,
  stage,
  validatePlan,
  type ChallengeGame,
  type Plan,
  type Rule,
  type Stage,
} from '@/lib/challenges'
import styles from '@/app/challenges/studio.module.css'

export function ChallengeBuilder({
  games,
  initial,
  onUse,
}: {
  games: ChallengeGame[]
  initial?: Plan
  onUse: (design: Plan) => void
}) {
  const [draft, setDraft] = useState<Plan>(
    () => initial ?? plan('My arcade route', []),
  )
  const [rule, setRule] = useState<Rule>('play')
  const [chosen, setChosen] = useState<string[]>([])
  const [count, setCount] = useState(1),
    [target, setTarget] = useState(10)
  const [error, setError] = useState('')
  const oneGame = ['score', 'combo', 'bank', 'best'].includes(rule)
  const useTarget = ['score', 'combo', 'bank'].includes(rule)
  const useCount = !['best', 'bank'].includes(rule)
  const pool = games.filter((g) => {
    if (rule === 'daily') return CAFE_GAMES.some((slug) => slug === g.slug)
    if (['finish', 'score', 'combo', 'bank', 'best'].includes(rule))
      return canScore(g.slug)
    return true
  })
  function updateStages(stages: Stage[]) {
    setDraft({ ...draft, stages })
    setError('')
  }
  function addStage() {
    try {
      const s = stage(
        rule,
        chosen,
        useCount ? count : 1,
        useTarget ? target : 0,
      )
      validatePlan(plan('Stage', [s]), games)
      if (draft.stages.length >= 8)
        throw new Error('A route can have up to eight stages.')
      updateStages([...draft.stages, s])
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <section className={styles.card} aria-labelledby="build-title">
      <h2 id="build-title">Build a challenge</h2>
      <label>
        Route name
        <input
          maxLength={80}
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
      </label>
      <fieldset>
        <legend>Add a stage</legend>
        <label>
          Goal
          <select
            value={rule}
            onChange={(e) => {
              setRule(e.target.value as Rule)
              setChosen([])
              setError('')
            }}
          >
            {Object.entries(RULES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {oneGame ? (
          <label>
            Stage game
            <select
              value={chosen[0] ?? ''}
              onChange={(e) =>
                setChosen(e.target.value ? [e.target.value] : [])
              }
            >
              <option value="">Choose a game</option>
              {pool.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <fieldset>
            <legend>Eligible games</legend>
            {pool.length > MAX_STAGE_GAMES && (
              <p>Choose up to {MAX_STAGE_GAMES} games per stage.</p>
            )}
            <button
              type="button"
              onClick={() =>
                setChosen(
                  chosen.length
                    ? []
                    : pool.slice(0, MAX_STAGE_GAMES).map((g) => g.slug),
                )
              }
            >
              {chosen.length
                ? 'Clear game choices'
                : pool.length > MAX_STAGE_GAMES
                  ? `Choose first ${MAX_STAGE_GAMES} games`
                  : 'Choose all games'}
            </button>
            <div className={styles.choices}>
              {pool.map((g) => (
                <label key={g.slug}>
                  <input
                    type="checkbox"
                    disabled={
                      chosen.length >= MAX_STAGE_GAMES &&
                      !chosen.includes(g.slug)
                    }
                    checked={chosen.includes(g.slug)}
                    onChange={(e) =>
                      setChosen(
                        e.target.checked
                          ? [...chosen, g.slug]
                          : chosen.filter((s) => s !== g.slug),
                      )
                    }
                  />
                  {g.title}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className={styles.controls}>
          {useCount && (
            <label>
              Required count
              <input
                type="number"
                min="1"
                max="100"
                value={count || ''}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </label>
          )}
          {useTarget && (
            <label>
              Score target
              <input
                type="number"
                min="0"
                max="1000000000"
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
              />
            </label>
          )}
        </div>
        <button onClick={addStage}>Add stage</button>
      </fieldset>
      {draft.stages.length > 0 && (
        <ol className={styles.stageList}>
          {draft.stages.map((s, i) => (
            <li key={i}>
              <strong>
                {i + 1}. {describeStage(s, games)}
              </strong>
              <div className={styles.controls}>
                {i > 0 && (
                  <button
                    aria-label={`Move stage ${i + 1} earlier`}
                    onClick={() => {
                      const next = [...draft.stages]
                      ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
                      updateStages(next)
                    }}
                  >
                    Move earlier
                  </button>
                )}
                <button
                  aria-label={`Remove stage ${i + 1}`}
                  onClick={() =>
                    updateStages(draft.stages.filter((_, ix) => ix !== i))
                  }
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className={styles.controls}>
        <label>
          Time limit (minutes)
          <input
            type="number"
            min="1"
            max="10080"
            placeholder="Unlimited"
            value={draft.minutes ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                minutes: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        </label>
        <label>
          Attempt limit
          <input
            type="number"
            min="1"
            max="1000"
            placeholder="Unlimited"
            value={draft.attempts ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                attempts: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        </label>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <button
        className={styles.primary}
        onClick={() => {
          try {
            onUse(validatePlan(draft, games))
          } catch (e) {
            setError((e as Error).message)
          }
        }}
      >
        Preview route
      </button>
    </section>
  )
}
