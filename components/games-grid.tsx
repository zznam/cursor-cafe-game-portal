'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, Gamepad2, Search, Shuffle, SlidersHorizontal } from 'lucide-react'
import { GameCard } from '@/components/game-card'
import { getGames } from '@/lib/api'
import type { GameMetadata } from '@/types/game'
import type { CatalogFilters } from '@/lib/server/catalog'
import styles from './library.module.css'

const PAGE_SIZE = 24

export function GamesGrid({
  games,
  categories,
  filters,
  total,
}: {
  games: GameMetadata[]
  categories: string[]
  filters: CatalogFilters
  total: number
}) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [navigating, startTransition] = useTransition()
  const [items, setItems] = useState(games)
  const [loading, setLoading] = useState<'more' | 'random' | null>(null)
  const [error, setError] = useState<{ text: string; action?: 'more' | 'random' }>()
  const advancedCount = [filters.duration, filters.mood, filters.touch].filter(value => value !== undefined).length
  const [expanded, setExpanded] = useState(advancedCount > 0)

  const busy = Boolean(loading || navigating)

  function query(overrides: Record<string, string> = {}) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(filters)) {
      if (key !== 'limit' && key !== 'offset' && value !== undefined) params.set(key, String(value))
    }
    for (const [key, value] of Object.entries(overrides)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    return params
  }

  function navigate(params: URLSearchParams) {
    startTransition(() => router.push(params.size ? `/games?${params}` : '/games', { scroll: false }))
  }

  function clear() {
    form.current?.reset()
    setExpanded(false)
    setError(undefined)
    navigate(new URLSearchParams())
  }

  async function more() {
    setLoading('more')
    setError(undefined)
    try {
      const next = await getGames({ ...filters, limit: PAGE_SIZE, offset: items.length })
      setItems(previous => [...previous, ...next.filter(item => !previous.some(old => old.id === item.id))])
    } catch {
      setError({ text: 'Could not load more games.', action: 'more' })
    } finally {
      setLoading(null)
    }
  }

  async function surprise() {
    setLoading('random')
    setError(undefined)
    try {
      const response = await fetch(`/api/games/random?${query()}`)
      if (!response.ok) throw new Error('Could not choose a game.')
      const game: GameMetadata | null = await response.json()
      if (game) startTransition(() => router.push(`/games/${game.slug}`))
      else setError({ text: 'No matching games. Try clearing a filter.' })
    } catch {
      setError({ text: 'Could not choose a game.', action: 'random' })
    } finally {
      setLoading(null)
    }
  }

  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>All Games</h1>
          <p>Find a game for your next coffee break.</p>
        </div>
        <button className={styles.secondary} type="button" disabled={busy || !total} onClick={surprise}>
          <Shuffle aria-hidden="true" /> {loading === 'random' ? 'Choosing a game…' : 'Surprise me'}
        </button>
      </div>

      <form
        ref={form}
        className={styles.searchForm}
        role="search"
        aria-label="Filter the game catalog"
        onSubmit={event => {
          event.preventDefault()
          const values = Object.fromEntries(new FormData(event.currentTarget))
          const overrides = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value).trim()]))
          navigate(query(overrides))
        }}
      >
        <div className={styles.fields}>
          <label className={styles.searchLabel}>
            <span>Search</span>
            <span className={styles.searchInput}>
              <Search aria-hidden="true" />
              <input type="search" name="search" defaultValue={filters.search ?? ''} maxLength={80} placeholder="Game name or keyword" />
            </span>
          </label>
          <button
            type="button"
            className={styles.disclose}
            aria-expanded={expanded}
            aria-controls="advanced-game-filters"
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal aria-hidden="true" /> Filters{advancedCount > 0 && ` (${advancedCount})`}
          </button>
          <div id="advanced-game-filters" className={styles.advanced} data-expanded={expanded}>
            <div className={styles.filterField}>
              <label htmlFor="catalog-mood">Mood</label>
              <select id="catalog-mood" name="mood" defaultValue={filters.mood ?? ''}>
                <option value="">Any mood</option>
                {['Relaxed', 'Focused', 'Energetic'].map(mood => <option key={mood}>{mood}</option>)}
              </select>
            </div>
            <div className={styles.filterField}>
              <label htmlFor="catalog-duration">Session length</label>
              <select id="catalog-duration" name="duration" defaultValue={filters.duration ?? ''}>
                <option value="">Any length</option>
                <option value="quick">Up to 3 minutes</option>
                <option value="short">4–5 minutes</option>
                <option value="long">Over 5 minutes</option>
              </select>
            </div>
            <div className={styles.filterField}>
              <label htmlFor="catalog-touch">Input support</label>
              <select id="catalog-touch" name="touch" defaultValue={filters.touch === undefined ? '' : String(filters.touch)}>
                <option value="">Any input</option>
                <option value="true">Touch friendly</option>
                <option value="false">Keyboard / mouse only</option>
              </select>
            </div>
          </div>
          <button className={styles.primary} type="submit" disabled={busy}>Find games</button>
        </div>
      </form>

      <div className={styles.categories} role="group" aria-label="Game categories">
        {['', ...categories].map(category => (
          <button
            key={category}
            type="button"
            aria-pressed={(filters.category ?? '') === category}
            disabled={busy}
            onClick={() => navigate(query({ category }))}
          >
            {category || 'All'}
          </button>
        ))}
      </div>

      <div className={styles.resultsBar}>
        <p role="status">{busy ? 'Loading games…' : `${items.length} of ${total} games ready to play`}</p>
        {query().size > 0 && <button className={styles.reset} disabled={busy} onClick={clear}>Reset filters</button>}
        <label className={styles.sort}>
          Sort by
          <select
            aria-label="Sort by"
            value={filters.sort ?? 'popular'}
            disabled={busy}
            onChange={event => navigate(query({ sort: event.target.value }))}
          >
            <option value="popular">Most played</option>
            <option value="rating">Top rated</option>
            <option value="newest">Newest</option>
            <option value="title">A–Z</option>
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className={styles.alert}>
          {error.text}{' '}
          {error.action && <button onClick={error.action === 'random' ? surprise : more}>Retry</button>}
        </p>
      )}
      {items.length ? (
        <div className={styles.grid} aria-busy={busy}>
          {items.map(game => <GameCard key={game.id} game={game} />)}
        </div>
      ) : (
        <div className={styles.empty}>
          <Gamepad2 aria-hidden="true" />
          <h2>No games match these filters.</h2>
          <p>Try a shorter search or choose another category.</p>
          <button className={styles.primary} disabled={busy} onClick={clear}>Clear all filters</button>
        </div>
      )}
      {items.length < total && (
        <div className={styles.pagination}>
          <button className={styles.secondary} disabled={busy} onClick={more}>
            {loading === 'more' ? 'Loading…' : 'Load more games'} <ChevronDown aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  )
}
