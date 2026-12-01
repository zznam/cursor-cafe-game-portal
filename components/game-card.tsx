'use client'

import { useId } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Check, Clock3, Heart, Play, Star } from 'lucide-react'
import { useBrowserStorage } from '@/hooks/use-browser-storage'
import { usePassport } from '@/hooks/use-passport'
import { gameCoverUrl } from '@/lib/game-cover'
import { toggleFavorite } from '@/lib/game-loader'
import type { GameMetadata } from '@/types/game'
import styles from './game-card.module.css'

export function GameCard({ game }: { game: GameMetadata }) {
  const titleId = useId()
  const stored = useBrowserStorage('favorites')
  const passport = usePassport()
  const played = Boolean(passport.stamps[game.slug])
  const best = passport.bests[game.slug]
  let favorite = false
  try {
    const parsed: unknown = JSON.parse(stored || '[]')
    favorite = Array.isArray(parsed) && parsed.includes(game.id)
  } catch { /* Ignore invalid local storage. */ }

  return (
    <article className={styles.card}>
      <Link href={`/games/${game.slug}`} aria-labelledby={titleId} className={styles.link}>
        <div className={styles.cover}>
          <Image alt="" src={gameCoverUrl(game)} fill unoptimized className={styles.art} />
        </div>
        <div className={styles.body}>
          <div className={styles.metadata}>
            <span className={styles.genre}>
              <span className={styles.category}>{game.category}</span>
              {game.mood && <span className={styles.mood}>{game.mood}</span>}
            </span>
            {game.sessionMinutes && <span><Clock3 aria-hidden="true" />{game.sessionMinutes} min</span>}
          </div>
          <h3 id={titleId}>{game.title}</h3>
          <p className={styles.description}>{game.description}</p>
          {played && <p className={styles.progress}><Check aria-hidden="true" /> Played{best && ` · Best ${best.label}`}</p>}
          <div className={styles.stats}>
            <span><Star className={styles.star} aria-hidden="true" />{game.averageRating > 0 ? game.averageRating.toFixed(1) : 'New'}</span>
            <span><Play aria-hidden="true" />{game.playCount.toLocaleString()} plays</span>
            <span className={styles.input}>{game.touch ? 'Touch + desktop' : 'Keyboard / mouse'}</span>
          </div>
        </div>
      </Link>
      <button
        type="button"
        className={styles.heart}
        aria-label={`${favorite ? 'Remove' : 'Add'} ${game.title} ${favorite ? 'from' : 'to'} favorites`}
        aria-pressed={favorite}
        onClick={() => toggleFavorite(game.id)}
      >
        <Heart aria-hidden="true" />
      </button>
    </article>
  )
}
