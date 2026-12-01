'use client'

import { useState, type FormEvent } from 'react'
import { formats, rulesSchema, type Rules } from '@/lib/tournaments'
import styles from './tournaments.module.css'

export type TournamentGame = { slug: string; title: string }

export function TournamentSetup({
  games,
  initial,
  onStart,
  onCancel,
}: {
  games: TournamentGame[]
  initial?: Rules
  onStart: (rules: Rules) => Promise<void>
  onCancel?: () => void
}) {
  const [format, setFormat] = useState<Rules['format']>(
    initial?.format || 'knockout',
  )
  const [doubles, setDoubles] = useState(initial?.doubles || false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const date = String(data.get('start') || '')
    const parsed = rulesSchema.safeParse({
      title: data.get('name'),
      game: data.get('game'),
      scoreOrder: data.get('scoreOrder'),
      format,
      doubles,
      names: String(data.get('entrants'))
        .split(/\r?\n/)
        .map((n) => n.trim())
        .filter(Boolean),
      playoff: format !== 'knockout' && data.has('playoff'),
      bronze: format === 'knockout' && data.has('bronze'),
      rounds: format === 'swiss' ? Number(data.get('rounds')) : 1,
      stations: Number(data.get('stations')),
      minutes: Number(data.get('minutes')),
      start: date
        ? new Date(date).getTime()
        : Math.floor(Date.now() / 60_000) * 60_000,
    })
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      setError(
        issue.path[0] === 'names'
          ? 'Enter 2 to 16 player names, each up to 40 characters.'
          : issue.message,
      )
      return
    }
    setSaving(true)
    try {
      await onStart(parsed.data)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'The event could not be saved.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className={styles.sheet}>
      <h2>{initial ? 'Set up a rematch' : 'Set up a tournament'}</h2>
      <div className={styles.fields}>
        <label>
          Event name
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={
              initial ? initial.title.slice(0, 70) + ' rematch' : ''
            }
            placeholder="Friday night arcade"
          />
        </label>
        <label>
          Game
          <select
            name="game"
            defaultValue={initial?.game || games[0]?.slug || 'open-play'}
          >
            <option value="open-play">Host’s choice</option>
            {initial &&
              initial.game !== 'open-play' &&
              !games.some((g) => g.slug === initial.game) && (
                <option value={initial.game}>{initial.game}</option>
              )}
            {games.map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Format
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as Rules['format'])}
          >
            {Object.entries(formats).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Winning score
          <select
            name="scoreOrder"
            defaultValue={initial?.scoreOrder || 'high'}
          >
            <option value="high">Higher score wins</option>
            <option value="low">Lower time or strokes wins</option>
          </select>
        </label>
        <label>
          Entrant type
          <select
            value={doubles ? 'doubles' : 'singles'}
            onChange={(e) => setDoubles(e.target.value === 'doubles')}
          >
            <option value="singles">Singles</option>
            <option value="doubles">Balanced doubles</option>
          </select>
        </label>
      </div>
      <label>
        Players in seed order
        <textarea
          name="entrants"
          rows={5}
          required
          defaultValue={initial?.names.join('\n')}
          placeholder={'Alex\nBlair\nCasey\nDrew'}
          aria-describedby="roster-help"
        />
      </label>
      <p id="roster-help" className={styles.hint}>
        Enter 2–16 names, one per line, strongest first.{' '}
        {doubles &&
          'Doubles pairs the highest seed with the lowest. Enter an even number of players.'}
      </p>
      {format === 'swiss' && (
        <label>
          Swiss rounds
          <input
            type="number"
            name="rounds"
            min={1}
            max={5}
            defaultValue={initial?.rounds || 2}
            required
          />
        </label>
      )}
      {format === 'knockout' ? (
        <label key="bronze" className={styles.check}>
          <input
            type="checkbox"
            name="bronze"
            defaultChecked={initial?.bronze ?? true}
          />{' '}
          Third-place match for fields of four or more
        </label>
      ) : (
        <label key="playoff" className={styles.check}>
          <input
            type="checkbox"
            name="playoff"
            defaultChecked={initial?.playoff ?? false}
          />{' '}
          Championship match between the top two
        </label>
      )}
      <fieldset className={styles.schedule}>
        <legend>Station schedule</legend>
        <div className={styles.fields}>
          <label>
            Local start time
            <input type="datetime-local" name="start" />
          </label>
          <label>
            Stations
            <input
              type="number"
              name="stations"
              min={1}
              max={8}
              defaultValue={initial?.stations || 1}
              required
            />
          </label>
          <label>
            Minutes per match
            <input
              type="number"
              name="minutes"
              min={1}
              max={240}
              defaultValue={initial?.minutes || 10}
              required
            />
          </label>
        </div>
        <p className={styles.hint}>Leave the start time blank to begin now.</p>
      </fieldset>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" disabled={saving} className="action-primary">
          Start tournament
        </button>
        {onCancel && (
          <button type="button" className="action-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
