import type { Metadata } from 'next'
import { getGames } from '@/lib/server/catalog'
import { FavoritesList } from '@/components/favorites-list'
import styles from '@/components/library.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'My Favorites — Cursor Café',
  description: 'The games you have saved at Cursor Café.',
}

export default async function FavoritesPage() {
  const games = await getGames({ limit: 100 })
  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1>My Favorites</h1>
          <p>Your saved games, ready for another round.</p>
        </div>
      </div>
      <FavoritesList games={games} />
    </div>
  )
}
