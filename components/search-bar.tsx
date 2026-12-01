'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Gamepad2, Search, X } from 'lucide-react'
import type { GameMetadata } from '@/types/game'

export function SearchBar() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GameMetadata[]>([])
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('ready')
  const [isOpen, setIsOpen] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const expanded = isOpen && Boolean(query.trim())

  useEffect(() => {
    if (!query.trim()) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const search = query.replace(/[^\p{L}\p{N}\s-]/gu, '').slice(0, 80)
        const response = await fetch(`/api/games?limit=8&search=${encodeURIComponent(search)}`, { signal: controller.signal })
        if (!response.ok) throw new Error('Search unavailable')
        const games: GameMetadata[] = await response.json()
        if (!controller.signal.aborted) {
          setResults(games)
          setPhase('ready')
        }
      } catch {
        if (!controller.signal.aborted) setPhase('error')
      }
    }, 200)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query])

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      if (document.querySelector('dialog[open], [aria-modal="true"], .game-shell canvas')) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    document.addEventListener('keydown', focusSearch)
    return () => document.removeEventListener('keydown', focusSearch)
  }, [])

  function changeQuery(value: string) {
    setQuery(value)
    setSelectedIndex(-1)
    setResults([])
    setPhase(value.trim() ? 'loading' : 'ready')
    setIsOpen(true)
  }

  function goToGame(slug: string) {
    setIsOpen(false)
    setQuery('')
    setSelectedIndex(-1)
    inputRef.current?.blur()
    router.push(`/games/${slug}`)
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      setIsOpen(false)
      setSelectedIndex(-1)
      inputRef.current?.blur()
      return
    }
    if (!expanded || !results.length) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = event.key === 'ArrowDown'
        ? (selectedIndex + 1) % results.length
        : (selectedIndex <= 0 ? results.length - 1 : selectedIndex - 1)
      setSelectedIndex(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      goToGame(results[Math.max(0, selectedIndex)].slug)
    }
  }

  return (
    <div className="game-search" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false)
    }}>
      <div className="search-field">
        <Search size={17} aria-hidden="true" />
        <input ref={inputRef} type="text" role="combobox" aria-label="Search games" aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined} aria-autocomplete="list"
          aria-activedescendant={expanded && selectedIndex >= 0 ? `${listId}-${selectedIndex}` : undefined}
          placeholder="Search games…" autoComplete="off" value={query} maxLength={80}
          onChange={event => changeQuery(event.target.value)} onFocus={() => setIsOpen(true)} onKeyDown={handleKeyDown} />
        {query ? (
          <button type="button" className="search-clear" aria-label="Clear search" onClick={() => {
            changeQuery('')
            inputRef.current?.focus()
          }}><X size={16} /></button>
        ) : <kbd aria-hidden="true">/</kbd>}
      </div>
      {expanded && (
        <div className="search-popover">
          <div id={listId} role="listbox" aria-label="Matching games" aria-busy={phase === 'loading'}>
            {results.map((game, index) => (
              <button type="button" key={game.id} id={`${listId}-${index}`} role="option" tabIndex={-1}
                aria-selected={index === selectedIndex} className="search-option"
                onMouseDown={event => event.preventDefault()} onMouseEnter={() => setSelectedIndex(index)} onClick={() => goToGame(game.slug)}>
                <Gamepad2 size={20} aria-hidden="true" />
                <span>{game.title}<small>{game.category} · {game.developerName}</small></span>
              </button>
            ))}
          </div>
          {phase === 'loading' && <p role="status" className="search-message">Searching games…</p>}
          {phase === 'error' && <p role="alert" className="search-message">Search is unavailable. Please try again.</p>}
          {phase === 'ready' && !results.length && <p role="status" className="search-message">No games found for “{query}”.</p>}
        </div>
      )}
    </div>
  )
}
