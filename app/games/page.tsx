import type { Metadata } from 'next'
import { getGames, countGames } from '@/lib/server/catalog'
import { GAME_CATEGORIES } from '@/types/game'
import { gamesQuerySchema } from '@/lib/validation'
import { GamesGrid } from '@/components/games-grid'
import styles from '@/components/library.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'All Games — Cursor Café' }

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const parsed = gamesQuerySchema.safeParse(await searchParams)
  const filters = parsed.success
    ? { ...parsed.data, limit: 24, offset: 0 }
    : gamesQuerySchema.parse({})
  const [games, total] = await Promise.all([getGames(filters), countGames(filters)])
  return (
    <div className={styles.page}>
      {!parsed.success && (
        <p role="alert" className={styles.alert}>
          Those filters were invalid. Showing all games. Search with letters, numbers, spaces or hyphens.
        </p>
      )}
      <GamesGrid
        key={JSON.stringify(filters)}
        games={games}
        categories={[...GAME_CATEGORIES]}
        filters={filters}
        total={total}
      />
    </div>
  )
}
