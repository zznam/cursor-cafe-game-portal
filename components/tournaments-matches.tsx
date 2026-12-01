'use client'

import { useState, type FormEvent } from 'react'
import {
  type Match,
  type Score,
  type Standing,
  type Tournament,
  winner,
} from '@/lib/tournaments'
import styles from './tournaments.module.css'

export const roundLabel = (m: Match) =>
  m.kind === 'bronze'
    ? 'Third-place match'
    : m.kind === 'final'
      ? 'Championship'
      : `Round ${m.round} · Match ${m.slot}`

function MatchEditor({
  match,
  event,
  names,
  onSave,
}: {
  match: Match
  event: Tournament
  names: Map<number, string>
  onSave: (id: string, score: Score | null) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const a = names.get(match.a || 0) || 'To be decided',
    b = names.get(match.b || 0) || 'To be decided'
  const awaiting =
    match.kind === 'bronze'
      ? 'Awaiting semifinal results'
      : match.kind === 'final' && event.rules.format !== 'knockout'
        ? 'Awaiting the top two qualifiers'
        : 'Awaiting the previous round'
  const matchTitle = match.bye
    ? names.get(match.bye) + ' · Bye'
    : !match.a && !match.b
      ? awaiting
      : a + ' vs ' + b
  const win = winner(match)
  const score = match.score
  async function save(next: Score | null) {
    setSaving(true)
    try {
      await onSave(match.id, next)
      setEditing(false)
      setMessage('')
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : 'Could not save the result.',
      )
    } finally {
      setSaving(false)
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    void save({
      type: 'score',
      a: Number(form.get('a')),
      b: Number(form.get('b')),
    })
  }

  return (
    <article className={styles.match} aria-label={roundLabel(match)}>
      <div>
        <p className={styles.kicker}>{roundLabel(match)}</p>
        <h3>{matchTitle}</h3>
        {match.bye ? (
          <p>Rest this round{match.kind === 'swiss' ? ' · 3 points' : ''}.</p>
        ) : (
          <>
            {match.at !== undefined && (
              <p>
                Station {match.station} ·{' '}
                <time dateTime={new Date(match.at).toISOString()}>
                  {new Date(match.at).toLocaleString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </time>
              </p>
            )}
            {score && (
              <p className={styles.result}>
                {score.type === 'score' ? `${score.a} – ${score.b}` : 'Forfeit'}{' '}
                · {win ? `${names.get(win)} wins` : 'Draw'}
              </p>
            )}
          </>
        )}
      </div>
      {match.a && match.b && !editing ? (
        <button
          type="button"
          className="action-secondary"
          onClick={() => setEditing(true)}
        >
          {score ? 'Edit result' : 'Record result'}
        </button>
      ) : null}
      {editing && (
        <form onSubmit={submit} className={styles.editor}>
          <div className={styles.fields}>
            <label>
              {a} score
              <input
                type="number"
                name="a"
                min={0}
                max={999999}
                required
                defaultValue={score?.type === 'score' ? score.a : ''}
              />
            </label>
            <label>
              {b} score
              <input
                type="number"
                name="b"
                min={0}
                max={999999}
                required
                defaultValue={score?.type === 'score' ? score.b : ''}
              />
            </label>
          </div>
          {score &&
            (event.rules.format !== 'league' || event.rules.playoff) && (
              <p className={styles.hint}>
                Changing opponents clears results for affected matches. Undo
                restores the previous board.
              </p>
            )}
          <div className={styles.actions}>
            <button disabled={saving} className="action-primary">
              Save score
            </button>
            <button
              type="button"
              className="action-secondary"
              onClick={() => {
                setEditing(false)
                setMessage('')
              }}
            >
              Cancel
            </button>
          </div>
          <details>
            <summary>Forfeits and score removal</summary>
            <div className={styles.actions}>
              <button
                disabled={saving}
                type="button"
                className={styles.utility}
                onClick={() => void save({ type: 'forfeit', side: 'a' })}
              >
                {a} forfeits
              </button>
              <button
                disabled={saving}
                type="button"
                className={styles.utility}
                onClick={() => void save({ type: 'forfeit', side: 'b' })}
              >
                {b} forfeits
              </button>
              {score && (
                <button
                  disabled={saving}
                  type="button"
                  className={styles.utility}
                  onClick={() => void save(null)}
                >
                  Remove result
                </button>
              )}
            </div>
          </details>
          {message && (
            <p role="alert" className={styles.error}>
              {message}
            </p>
          )}
        </form>
      )}
    </article>
  )
}

export function MatchBoard({
  event,
  matches,
  standings,
  onSave,
}: {
  event: Tournament
  matches: Match[]
  standings: Standing[]
  onSave: (id: string, score: Score | null) => Promise<void>
}) {
  const [seed, setSeed] = useState('all'),
    [status, setStatus] = useState('all'),
    [round, setRound] = useState('all')
  const names = new Map(standings.map((p) => [p.seed, p.name]))
  const rounds = [...new Set(matches.map((m) => m.round))]
  const visibleRound = rounds.includes(Number(round)) ? round : 'all'
  const filtered = matches.filter((m) => {
    const participant =
      seed === 'all' || m.a === Number(seed) || m.b === Number(seed)
    if (
      !participant ||
      (visibleRound !== 'all' && m.round !== Number(visibleRound))
    )
      return false
    if (status === 'ready') return Boolean(m.a && m.b && !m.score && !m.bye)
    if (status === 'finished') return Boolean(m.score)
    return true
  })
  return (
    <section aria-label="Match board" className={styles.sheet}>
      <div className={styles.row}>
        <h2>Match board</h2>
        <button
          className={`action-secondary ${styles.noPrint}`}
          onClick={() => window.print()}
        >
          Print match sheet
        </button>
      </div>
      <div className={`${styles.fields} ${styles.noPrint}`}>
        <label>
          Entrant itinerary
          <select value={seed} onChange={(e) => setSeed(e.target.value)}>
            <option value="all">All entrants</option>
            {[...standings]
              .sort((a, b) => a.seed - b.seed)
              .map((p) => (
                <option key={p.seed} value={p.seed}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Round sheet
          <select
            value={visibleRound}
            onChange={(e) => setRound(e.target.value)}
          >
            <option value="all">Every round</option>
            {rounds.map((r) => (
              <option key={r} value={r}>
                Round {r}
              </option>
            ))}
          </select>
        </label>
        <label>
          Match status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All matches</option>
            <option value="ready">Ready to play</option>
            <option value="finished">Results recorded</option>
          </select>
        </label>
      </div>
      {seed !== 'all' && (
        <p className={styles.hint}>Itinerary for {names.get(Number(seed))}</p>
      )}
      {filtered.length === 0 && (
        <p className={styles.hint}>No matches match these filters.</p>
      )}
      <div className={styles.fixtures}>
        {filtered.map((match) => (
          <MatchEditor
            key={
              match.id +
              '/' +
              (match.a || '') +
              '/' +
              (match.b || '') +
              '/' +
              JSON.stringify(match.score)
            }
            match={match}
            names={names}
            event={event}
            onSave={onSave}
          />
        ))}
      </div>
    </section>
  )
}
