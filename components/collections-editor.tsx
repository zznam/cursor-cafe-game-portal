'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Play, X } from 'lucide-react'
import {
  compareShelves,
  distinctName,
  fromFavorites,
  matches,
  move,
  recipeFor,
  shelfSlugs,
  unique,
  type Shelf,
  type ShelfGame,
  type ShelfRules,
} from '@/lib/collections'
import { gameCoverUrl } from '@/lib/game-cover'
import type { LibraryEdit } from './collections-workspace'
import { CollectionRules } from './collections-rules'
import styles from './collections.module.css'

export function CollectionEditor({
  shelf,
  active,
  games,
  played,
  favorites,
  save,
  select,
}: {
  shelf: Shelf
  active: Shelf[]
  games: ShelfGame[]
  played: Set<string>
  favorites: string
  save: LibraryEdit
  select: (id: string) => void
}) {
  const [search, setSearch] = useState('')
  const [rules, setRules] = useState<ShelfRules>(
    shelf.kind === 'smart' ? shelf.rules : {},
  )
  const [compared, setCompared] = useState('')
  const [copyMessage, setCopyMessage] = useState('')
  const [pickerOpen, setPickerOpen] = useState(
    shelf.kind === 'manual' && shelf.slugs.length === 0,
  )
  const catalog = new Map(games.map((game) => [game.slug, game]))
  const order = shelfSlugs(shelf, games, played)
  const available = order.filter((slug) => catalog.has(slug))
  const covered = available.filter((slug) => played.has(slug)).length
  const matchesFilter = games.filter((game) =>
    matches(game, rules, played, search),
  )
  const addable = matchesFilter.filter((game) => !order.includes(game.slug))
  const favoriteSlugs = fromFavorites(favorites, games)
  const other = active.find(
    (item) => item.id === compared && item.id !== shelf.id,
  )
  const comparison = other
    ? compareShelves(order, shelfSlugs(other, games, played))
    : null
  const recipe = JSON.stringify(recipeFor(shelf), null, 2)
  const modify = (edit: (current: Shelf) => Shelf, message = '') =>
    save(
      (library) => ({
        ...library,
        shelves: library.shelves.map((item) =>
          item.id === shelf.id ? edit(item) : item,
        ),
      }),
      message,
    )
  function add(slugs: string[]) {
    return modify((item) => {
      if (item.kind !== 'manual') return item
      const combined = unique([...item.slugs, ...slugs])
      if (combined.length > 500)
        throw new Error('A collection can hold up to 500 games.')
      return { ...item, slugs: combined }
    }, 'Games added to the shelf.')
  }
  const titles = new Map<string, number>()
  for (const game of games)
    titles.set(game.title, (titles.get(game.title) ?? 0) + 1)
  const titleFor = (slug: string) => {
    const game = catalog.get(slug)
    if (!game) return slug
    return (titles.get(game.title) ?? 0) > 1
      ? `${game.title} (${game.category})`
      : game.title
  }
  return (
    <section
      id="collection-detail"
      tabIndex={-1}
      className={styles.editor}
      aria-label="Selected collection"
    >
      <div className={styles.panel}>
        <div className={styles.topline}>
          <span className={styles.meta}>
            {shelf.kind === 'smart' ? 'Smart shelf' : 'Hand-picked collection'}
          </span>
          <Link
            className={styles.second}
            href={`/collections?view=sessions&shelf=${shelf.id}`}
          >
            <Play size={14} />
            Plan a session
          </Link>
        </div>
        <h2 className={styles.big}>{shelf.name}</h2>
        <div className={styles.coverage}>
          <span>
            {covered} of {available.length} available games played
          </span>
          <progress
            aria-label="Collection play coverage"
            value={covered}
            max={Math.max(available.length, 1)}
          />
        </div>
        {order.length > 0 ? (
          <ol className={styles.gameList}>
            {order.map((slug, index) => {
              const game = catalog.get(slug)
              return (
                <li key={slug}>
                  <span className={styles.position}>{index + 1}</span>
                  {game && (
                    <Image
                      src={gameCoverUrl(game)}
                      alt=""
                      width={68}
                      height={40}
                      unoptimized
                    />
                  )}
                  <div className={styles.rowTitle}>
                    {game ? (
                      <Link href={`/games/${slug}`}>{titleFor(slug)}</Link>
                    ) : (
                      <strong>{slug}</strong>
                    )}
                    <small>
                      {game
                        ? [
                            game.category,
                            game.sessionMinutes && `${game.sessionMinutes} min`,
                            played.has(slug) && 'Played',
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : 'Unavailable in this catalog'}
                    </small>
                  </div>
                  {shelf.kind === 'manual' && (
                    <div className={styles.rowButtons}>
                      <button
                        aria-label={`Move ${titleFor(slug)} up`}
                        disabled={index === 0}
                        onClick={() =>
                          void modify((item) =>
                            item.kind === 'manual'
                              ? { ...item, slugs: move(item.slugs, slug, -1) }
                              : item,
                          )
                        }
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button
                        aria-label={`Move ${titleFor(slug)} down`}
                        disabled={index === order.length - 1}
                        onClick={() =>
                          void modify((item) =>
                            item.kind === 'manual'
                              ? { ...item, slugs: move(item.slugs, slug, 1) }
                              : item,
                          )
                        }
                      >
                        <ArrowDown size={16} />
                      </button>
                      <button
                        aria-label={`Remove ${titleFor(slug)}`}
                        onClick={() =>
                          void modify((item) =>
                            item.kind === 'manual'
                              ? {
                                  ...item,
                                  slugs: item.slugs.filter(
                                    (value) => value !== slug,
                                  ),
                                }
                              : item,
                          )
                        }
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        ) : (
          <p>
            {shelf.kind === 'smart'
              ? 'No games currently match these rules.'
              : 'Your collection is empty. Add games below.'}
          </p>
        )}
      </div>
      {shelf.kind === 'manual' ? (
        <details
          className={styles.panel}
          open={pickerOpen}
          onToggle={(event) => setPickerOpen(event.currentTarget.open)}
        >
          <summary>Add games</summary>
          <div className={styles.inline}>
            <button
              className={styles.second}
              disabled={!favoriteSlugs.some((slug) => !order.includes(slug))}
              onClick={() => void add(favoriteSlugs)}
            >
              Add browser favorites
            </button>
          </div>
          <label>
            Find games to add
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Game name"
            />
          </label>
          <CollectionRules rules={rules} onChange={setRules} games={games} />
          <div className={styles.inline}>
            <strong>{matchesFilter.length} matching games</strong>
            <button
              className={styles.primary}
              disabled={!addable.length}
              onClick={() => void add(addable.map((game) => game.slug))}
            >
              Add all matches ({addable.length})
            </button>
          </div>
          <ul className={styles.picker}>
            {matchesFilter.map((game) => (
              <li key={game.slug}>
                <span>{titleFor(game.slug)}</span>
                <button
                  className={styles.second}
                  aria-label={`Add ${titleFor(game.slug)} to shelf`}
                  disabled={order.includes(game.slug)}
                  onClick={() => void add([game.slug])}
                >
                  {order.includes(game.slug) ? (
                    <Check size={16} aria-label="Added" />
                  ) : (
                    'Add'
                  )}
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <details className={styles.panel}>
          <summary>Smart shelf rules</summary>
          <CollectionRules rules={rules} onChange={setRules} games={games} />
          <div className={styles.actions}>
            <button
              className={styles.primary}
              disabled={!Object.values(rules).some(Boolean)}
              onClick={() =>
                void modify(
                  (item) => (item.kind === 'smart' ? { ...item, rules } : item),
                  'Smart rules updated.',
                )
              }
            >
              Update rules
            </button>
            <button
              className={styles.second}
              onClick={async () => {
                const id = crypto.randomUUID()
                if (
                  await save(
                    (library) => ({
                      ...library,
                      shelves: [
                        ...library.shelves,
                        {
                          version: 1,
                          id,
                          name: distinctName(
                            library.shelves,
                            shelf.name + ' snapshot',
                          ),
                          kind: 'manual',
                          archived: false,
                          slugs: order,
                        },
                      ],
                    }),
                    'Snapshot created.',
                  )
                )
                  select(id)
              }}
            >
              Save editable snapshot
            </button>
          </div>
        </details>
      )}
      {active.length > 1 && (
        <details className={styles.panel}>
          <summary>Compare collections</summary>
          <label>
            Compare with
            <select
              aria-label="Compare with"
              value={other?.id ?? ''}
              onChange={(e) => setCompared(e.target.value)}
            >
              <option value="">Choose a shelf</option>
              {active
                .filter((item) => item.id !== shelf.id)
                .map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
          {comparison && other && (
            <>
              <dl className={styles.comparison}>
                {(
                  [
                    ['In both', comparison.shared],
                    [`Only in ${shelf.name}`, comparison.onlyLeft],
                    [`Only in ${other.name}`, comparison.onlyRight],
                  ] as const
                ).map(([label, values]) => (
                  <div key={label}>
                    <dt>
                      {label} ({values.length})
                    </dt>
                    <dd>{values.map(titleFor).join(', ') || 'None'}</dd>
                  </div>
                ))}
              </dl>
              {shelf.kind === 'manual' && (
                <button
                  className={styles.primary}
                  disabled={!comparison.onlyRight.length}
                  onClick={() => void add(comparison.onlyRight)}
                >
                  Add missing games from {other.name}
                </button>
              )}
            </>
          )}
        </details>
      )}
      <details className={styles.panel}>
        <summary>Share collection recipe</summary>
        <p>
          Share this text to recreate the collection on another browser. It
          contains the game order or smart rules.
        </p>
        <label>
          Exported recipe
          <textarea
            aria-label="Exported recipe"
            readOnly
            value={recipe}
            rows={4}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
        <button
          className={styles.second}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(recipe)
              setCopyMessage('Recipe copied.')
            } catch {
              setCopyMessage('Select and copy the recipe above.')
            }
          }}
        >
          Copy recipe
        </button>
        <span role="status">{copyMessage}</span>
      </details>
      <details className={styles.panel}>
        <summary>Manage collection</summary>
        <p>
          Archived shelves stay available to restore. Past sessions stay in your
          history.
        </p>
        <button
          className={styles.second}
          onClick={() =>
            void modify(
              (item) => ({ ...item, archived: true }),
              'Shelf archived.',
            )
          }
        >
          Archive collection
        </button>
      </details>
    </section>
  )
}
