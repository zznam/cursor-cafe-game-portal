import { siteUrl } from '@/lib/server/config'
import { getGameBySlug, getGames, type CatalogFilters } from '@/lib/server/catalog'
import { GameCard } from '@/components/game-card'
import { GamePlayer } from '@/components/game-player'
import { supportsLeaderboard } from '@/lib/game-score'
import { gameCoverUrl } from '@/lib/game-cover'
import { Leaderboard } from '@/components/leaderboard'
import { RatingSystem } from '@/components/rating-system'
import { CommentsSection } from '@/components/comments-section'
import { GAME_CONTROLS } from '@/lib/game-controls'
import { ShareResult } from '@/components/share-result'
import { ChevronLeft, Share2, Star, Play, ExternalLink, Clock3, Gamepad2 } from 'lucide-react'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import styles from '@/app/play-pages.module.css'

export const dynamic = 'force-dynamic'

export default async function GamePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const game = await getGameBySlug(slug)

  if (!game) {
    notFound()
  }

  const [sameCategory, sameMood] = await Promise.all([
    getGames({ category: game.category, limit: 5 }),
    game.mood ? getGames({ mood: game.mood as CatalogFilters['mood'], limit: 9 }) : Promise.resolve([]),
  ])
  const related = [...sameCategory, ...sameMood]
    .filter((item, index, all) => item.id !== game.id && all.findIndex((other) => other.id === item.id) === index)
    .slice(0, 4)

  const controlsData = GAME_CONTROLS[game.slug]
  const controlsTitle = controlsData?.title ?? game.title
  const controlsList = controlsData?.controls ?? []

  const shareUrl = `${siteUrl()}/games/${game.slug}`
  const twitterShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`Play ${game.title} at Cursor Café`)}&url=${encodeURIComponent(shareUrl)}`

  return (
    <div className={styles.page}>
      <Link href="/games" className={styles.back}>
        <ChevronLeft size={16} aria-hidden="true" /> Back to Games
      </Link>
      <header className={styles.gameHeading}>
        <div className={styles.meta}>
          <span className={styles.category}>{game.category}</span>
          {game.sessionMinutes && <span><Clock3 size={15} /> {game.sessionMinutes} min</span>}
          <span><Gamepad2 size={16} /> {game.touch ? 'Touch + desktop' : 'Keyboard / mouse'}</span>
        </div>
        <h1>{game.title}</h1>
        <p id="game-description" className={styles.description}>{game.description}</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0 space-y-6">
          <GamePlayer
            packageName={game.packageName}
            gameId={game.id}
            gameSlug={game.slug}
            cover={gameCoverUrl(game)}
            category={game.category}
            title={controlsTitle}
            controls={controlsList}
          />
          <CommentsSection gameId={game.id} />
        </div>

        <aside className="space-y-6 min-w-0" aria-label="Game information and scores">
          <section className={styles.panel} aria-labelledby="about-game">
            {game.bannerUrl && (
              <div className={styles.banner}>
                <Image src={game.bannerUrl} alt="" fill sizes="(min-width: 1024px) 360px, 100vw" className="object-cover" />
              </div>
            )}
            <h2 id="about-game" className={styles.panelTitle}>About this game</h2>
            <div className={styles.panelBody}>
              <p>By <strong>{game.developerName}</strong></p>
              <div className={styles.metrics}>
                <span><Star size={16} /> {game.averageRating > 0 ? game.averageRating.toFixed(1) : 'New'} ({game.totalRatings} ratings)</span>
                <span><Play size={15} /> {game.playCount.toLocaleString()} plays</span>
              </div>
              {game.tags.length > 0 && (
                <ul className={styles.tags} aria-label="Game tags">
                  {game.tags.map(tag => <li key={tag}>{tag}</li>)}
                </ul>
              )}
              <div className={styles.actions}>
                <ShareResult text={`Play ${game.title} at Cursor Café: ${shareUrl}`} label="Share link" />
                <a href={twitterShareUrl} target="_blank" rel="noopener noreferrer"><Share2 size={15} /> Share on X</a>
                {game.developerUrl && (
                  <a href={game.developerUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Developer Website</a>
                )}
              </div>
            </div>
          </section>
          <Leaderboard gameId={game.id} gameSlug={supportsLeaderboard(game.slug) ? game.slug : undefined} />
          <RatingSystem gameId={game.id} />
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-12" aria-labelledby="related-heading">
          <h2 id="related-heading" className={styles.sectionTitle}>More like this</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map(item => <GameCard key={item.id} game={item} />)}
          </div>
        </section>
      )}
    </div>
  )
}
