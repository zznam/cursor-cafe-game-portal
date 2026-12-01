'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Archive, BookOpen, Clock3, History, Layers, Plus } from 'lucide-react'
import { gameCoverUrl } from '@/lib/game-cover'
import { usePassport } from '@/hooks/use-passport'
import { useBrowserStorage } from '@/hooks/use-browser-storage'
import { editLibrary, useCollections } from '@/lib/collections-store'
import {
  distinctName,
  importRecipe,
  parseRecipe,
  searchShelves,
  shelfSlugs,
  type Library,
  type Recipe,
  type ShelfGame,
  type ShelfRules,
} from '@/lib/collections'
import { CollectionRules } from './collections-rules'
import { CollectionEditor } from './collections-editor'
import { CollectionSessions } from './collections-sessions'
import styles from './collections.module.css'

export type LibraryEdit = (
  change: (library: Library) => Library,
  message?: string,
) => Promise<boolean>
export function CollectionsWorkspace({ games }: { games: ShelfGame[] }) {
  const { library, ready, temporary } = useCollections()
  const passport = usePassport()
  const favorites = useBrowserStorage('favorites')
  const view = useSearchParams().get('view') ?? 'shelves'
  const [selected, setSelected] = useState<string>()
  function select(id: string, previousFocus = document.activeElement) {
    setSelected(id)
    requestAnimationFrame(() => {
      if (
        document.activeElement === previousFocus ||
        document.activeElement === document.body
      ) {
        document.getElementById('collection-detail')?.focus()
      }
    })
  }
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'manual' | 'smart'>('manual')
  const [rules, setRules] = useState<ShelfRules>({})
  const [creating, setCreating] = useState(false)
  const [paste, setPaste] = useState('')
  const [preview, setPreview] = useState<Recipe>()
  const [importing, setImporting] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [pendingEdits, setPendingEdits] = useState(0)
  const status = pendingEdits ? 'Saving changes…' : notice
  const played = new Set(Object.keys(passport.stamps))
  const sampler = [
    'coffee-connections',
    'pastry-blocks',
    'cup-stack',
    'sugar-orbit',
  ].flatMap((slug) => games.find((game) => game.slug === slug) ?? [])
  const active = library.shelves.filter((shelf) => !shelf.archived)
  const archived = library.shelves.filter((shelf) => shelf.archived)
  const found = searchShelves(active, games, played, search)
  const selectedShelf = found.find((shelf) => shelf.id === selected) ?? found[0]
  const tab = view === 'sessions' || view === 'history' ? view : 'shelves'

  const save: LibraryEdit = async (change, message = '') => {
    setPendingEdits((count) => count + 1)
    try {
      await editLibrary(change)
      setError('')
      setNotice(message)
      return true
    } catch (err) {
      setNotice('')
      setError(
        err instanceof Error ? err.message : 'Could not save that change.',
      )
      return false
    } finally {
      setPendingEdits((count) => count - 1)
    }
  }
  async function create(recipe: Recipe) {
    const id = crypto.randomUUID()
    const ok = await save(
      (library) => ({
        ...library,
        shelves: [
          ...library.shelves,
          {
            ...recipe,
            id,
            archived: false,
            name: distinctName(library.shelves, recipe.name),
          },
        ],
      }),
      'Collection created.',
    )
    if (ok) {
      select(id)
      setSearch('')
      setCreating(false)
      setName('')
      setRules({})
    }
  }
  async function acceptRecipe() {
    if (!preview || importing) return
    const previousFocus = document.activeElement
    setImporting(true)
    let target = ''
    if (
      await save((library) => {
        const result = importRecipe(
          library.shelves,
          preview,
          crypto.randomUUID(),
        )
        target = result.id
        return { ...library, shelves: result.shelves }
      }, 'Recipe imported. Existing games keep their order.')
    ) {
      select(target, previousFocus)
      setSearch('')
      setPaste('')
      setPreview(undefined)
    }
    setImporting(false)
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Collections &amp; sessions</h1>
          <p>Build a shelf of games and plan a round for the time you have.</p>
        </div>
        <Layers aria-hidden="true" />
      </header>
      <nav aria-label="Collection workspace" className={styles.tabs}>
        {(
          [
            ['shelves', 'Your shelves', BookOpen],
            ['sessions', 'Session planner', Clock3],
            ['history', 'Session history', History],
          ] as const
        ).map(([key, label, Icon]) => (
          <Link
            key={key}
            href={
              key === 'shelves' ? '/collections' : `/collections?view=${key}`
            }
            scroll={false}
            aria-current={key === tab ? 'page' : undefined}
          >
            <Icon size={17} />
            {label}
          </Link>
        ))}
      </nav>
      <div role="status">
        {status && <p className={styles.notice}>{status}</p>}
      </div>
      {error && (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      )}
      {temporary && (
        <p className={styles.alert}>
          Browser storage is unavailable. Changes last in this tab. Export your
          shelf recipes to keep them.
        </p>
      )}
      {!ready ? (
        <p>Loading your collections…</p>
      ) : tab !== 'shelves' ? (
        <CollectionSessions
          games={games}
          library={library}
          activities={passport.activities}
          played={played}
          save={save}
          history={tab === 'history'}
        />
      ) : (
        <div className={styles.layout}>
          <aside className={styles.sidebar} aria-label="Shelf library">
            <div className={styles.panel}>
              <h2>Your shelves</h2>
              {active.length > 0 && (
                <label>
                  Find a shelf or game
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Type a shelf or game name"
                  />
                </label>
              )}
              <div className={styles.shelfList}>
                {found.map((shelf) => (
                  <button
                    key={shelf.id}
                    aria-pressed={shelf.id === selectedShelf?.id}
                    onClick={() => select(shelf.id)}
                  >
                    <strong>{shelf.name}</strong>
                    <small>
                      {shelf.kind === 'smart' ? 'Smart shelf' : 'Collection'} ·{' '}
                      {shelfSlugs(shelf, games, played).length} games
                    </small>
                  </button>
                ))}
                {active.length > 0 && !found.length && (
                  <p>No matching shelves.</p>
                )}
              </div>
              <button
                className={styles.primary}
                onClick={() => setCreating(!creating)}
                aria-expanded={creating}
              >
                <Plus size={16} />
                New collection
              </button>
              {creating && (
                <form
                  className={styles.form}
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!name.trim()) return
                    void create(
                      kind === 'manual'
                        ? { version: 1, name: name.trim(), kind, slugs: [] }
                        : { version: 1, name: name.trim(), kind, rules },
                    )
                  }}
                >
                  <label>
                    Collection name
                    <input
                      autoComplete="off"
                      required
                      maxLength={64}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label>
                    Collection type
                    <select
                      aria-label="Collection type"
                      value={kind}
                      onChange={(e) =>
                        setKind(e.target.value === 'smart' ? 'smart' : 'manual')
                      }
                    >
                      <option value="manual">Hand-picked</option>
                      <option value="smart">Smart shelf</option>
                    </select>
                  </label>
                  {kind === 'smart' && (
                    <>
                      <p>
                        Games join or leave automatically when they match these
                        rules.
                      </p>
                      <CollectionRules
                        games={games}
                        rules={rules}
                        onChange={setRules}
                      />
                    </>
                  )}
                  <button
                    className={styles.second}
                    disabled={
                      !name.trim() ||
                      (kind === 'smart' && !Object.values(rules).some(Boolean))
                    }
                  >
                    Create collection
                  </button>
                </form>
              )}
            </div>
            <details className={styles.panel}>
              <summary>Import a recipe</summary>
              <label>
                Collection recipe
                <textarea
                  aria-label="Collection recipe"
                  disabled={importing}
                  rows={4}
                  value={paste}
                  onChange={(e) => {
                    setPaste(e.target.value)
                    setPreview(undefined)
                  }}
                />
              </label>
              <button
                className={styles.second}
                disabled={importing || !paste.trim()}
                onClick={() => {
                  try {
                    setPreview(parseRecipe(paste))
                    setError('')
                    setNotice('')
                  } catch (err) {
                    setPreview(undefined)
                    setError((err as Error).message)
                  }
                }}
              >
                Preview import
              </button>
              {preview && (
                <div className={styles.inset}>
                  <strong>{preview.name}</strong>
                  <p>
                    {preview.kind === 'smart' ? 'Smart shelf' : 'Hand-picked'} ·{' '}
                    {shelfSlugs(preview, games, played).length} games
                  </p>
                  <p>
                    Matching collections merge. Unavailable games stay on the
                    shelf.
                  </p>
                  <button
                    className={styles.primary}
                    disabled={importing}
                    onClick={acceptRecipe}
                  >
                    Import collection
                  </button>
                </div>
              )}
            </details>
            {archived.length > 0 && (
              <details className={styles.panel}>
                <summary>
                  <Archive size={16} />
                  Archived shelves ({archived.length})
                </summary>
                {archived.map((shelf) => (
                  <div className={styles.inline} key={shelf.id}>
                    <strong>{shelf.name}</strong>
                    <button
                      className={styles.second}
                      onClick={async () => {
                        if (
                          await save(
                            (library) => ({
                              ...library,
                              shelves: library.shelves.map((item) =>
                                item.id === shelf.id
                                  ? { ...item, archived: false }
                                  : item,
                              ),
                            }),
                            'Shelf restored.',
                          )
                        ) {
                          select(shelf.id)
                          setSearch('')
                        }
                      }}
                    >
                      Restore {shelf.name}
                    </button>
                  </div>
                ))}
              </details>
            )}
          </aside>
          {selectedShelf ? (
            <CollectionEditor
              key={selectedShelf.id}
              shelf={selectedShelf}
              active={active}
              games={games}
              played={played}
              favorites={favorites}
              save={save}
              select={select}
            />
          ) : (
            <section className={styles.empty}>
              {!search && sampler.length > 0 ? (
                <div className={styles.samplerArt} aria-hidden="true">
                  {sampler.slice(0, 3).map((game) => (
                    <Image
                      key={game.slug}
                      src={gameCoverUrl(game)}
                      width={150}
                      height={85}
                      alt=""
                      unoptimized
                    />
                  ))}
                </div>
              ) : (
                <BookOpen size={42} />
              )}
              <h2>{search ? 'No matching shelf' : 'Start your first shelf'}</h2>
              <p>
                {search
                  ? 'Try another game or collection name.'
                  : 'Pick games yourself, use smart rules, or start with four café games.'}
              </p>
              {search ? (
                <button className={styles.second} onClick={() => setSearch('')}>
                  Clear shelf search
                </button>
              ) : (
                <button
                  className={styles.primary}
                  onClick={() =>
                    void create({
                      version: 1,
                      kind: 'manual',
                      name: 'Café sampler',
                      slugs: sampler.map((game) => game.slug),
                    })
                  }
                >
                  Create café sampler
                </button>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
