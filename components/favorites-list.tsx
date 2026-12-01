'use client'
import { useMemo } from 'react'
import Link from 'next/link'
import { Heart, Shuffle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { GameCard } from '@/components/game-card'
import { useBrowserStorage } from '@/hooks/use-browser-storage'
import type { GameMetadata } from '@/types/game'
import styles from './library.module.css'

export function FavoritesList({ games }: { games: GameMetadata[] }) {
  const stored = useBrowserStorage('favorites')
  const router = useRouter()
  const favorites = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(stored || '[]')
      if (!Array.isArray(parsed)) return []
      // Keep the order games were hearted, newest first.
      return parsed
        .filter((id): id is string => typeof id === 'string')
        .reverse()
        .map((id) => games.find((game) => game.id === id))
        .filter((game): game is GameMetadata => !!game)
    } catch {
      return []
    }
  }, [stored, games])

  if (!favorites.length) {
    return (
      <div className={styles.empty}>
        <Heart aria-hidden="true" />
        <h2>No favorites yet</h2>
        <p>Use the heart on a game to save it here on this browser.</p>
        <Link href="/games" className={styles.primary}>Browse games</Link>
      </div>
    )
  }

  return (
    <>
      <div className={styles.favoritesBar}>
        <p role="status">
          {favorites.length} favorite{favorites.length === 1 ? '' : 's'} saved
          on this browser
        </p>
        <button
          className={styles.secondary}
          onClick={() =>
            router.push(
              `/games/${favorites[Math.floor(Math.random() * favorites.length)].slug}`,
            )
          }
        >
          <Shuffle aria-hidden="true" /> Play a random favorite
        </button>
      </div>
      <div className={styles.grid}>
        {favorites.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </div>
    </>
  )
}
