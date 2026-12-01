import Link from 'next/link'
import Image from 'next/image'
import { BookOpen, Coffee, Dices, Flame, Gamepad2, Grid2X2, Play, Star, Trophy } from 'lucide-react'
import { getGames, countGames } from '@/lib/server/catalog'
import { dailyChallenge } from '@/lib/daily'
import { GameCard } from '@/components/game-card'
import { RecentlyPlayed } from '@/components/recently-played'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GAME_CATEGORIES } from '@/types/game'
import styles from './home.module.css'

export const dynamic = 'force-dynamic'
const picks = ['space-shooter', 'drift-king-2d', 'neon-snake', 'pastry-blocks']

export default async function HomePage() {
  const [games, gameCount] = await Promise.all([getGames({ limit: 100 }), countGames()])
  const gameBySlug = new Map(games.map(game => [game.slug, game]))
  const spotlight = picks.flatMap(slug => gameBySlug.get(slug) ?? [])
  const featured = [...spotlight, ...games.filter(game => game.featured && !picks.includes(game.slug))].slice(0, 4)
  const daily = gameBySlug.get(dailyChallenge().slug)
  const categories = GAME_CATEGORIES.filter(category => games.some(game => game.category === category))

  return (
    <div className={`shell-width ${styles.page}`}>
      <section className={styles.hero} aria-labelledby="home-title">
        <Image src="/art/cafe-arcade.webp" alt="Two glowing arcade cabinets beside a sunset café window" fill
          sizes="(max-width: 600px) 100vw, (max-width: 1400px) 65vw, 865px" preload className={styles.heroArt} />
        <div className={styles.heroContent}>
          <p className={styles.kicker}><Gamepad2 size={20} aria-hidden="true" /> The browser arcade</p>
          <h1 id="home-title">Coffee break.<br /><span>Arcade time.</span></h1>
          <p className={styles.heroIntro}>Find your next favorite among {gameCount} free browser games, from quick puzzles to high-score chases.</p>
          <div className={styles.heroActions}>
            <Link className={styles.heroPrimary} href="/games"><Play size={17} fill="currentColor" aria-hidden="true" />Browse games</Link>
            <Link className={styles.heroSecondary} href="/daily"><Coffee size={19} aria-hidden="true" />Daily challenge</Link>
          </div>
        </div>
      </section>

      {featured.length > 0 && <section className={styles.section} aria-labelledby="picks-title">
        <div className={styles.sectionHead}>
          <div className={styles.sectionTitle}><span className={styles.titleIcon}><Star size={22} /></span><h2 id="picks-title">Café picks</h2></div>
          <Link className={styles.libraryLink} href="/games"><Grid2X2 size={16} />View all games</Link>
        </div>
        <div className={styles.gameGrid}>{featured.map(game => <GameCard key={game.id} game={game} />)}</div>
      </section>}

      <RecentlyPlayed />

      <div className={styles.shortcutGrid}>
        <Link href="/daily" className={styles.shortcut}>
          <span className={styles.shortcutIcon}><Dices size={28} /></span>
          <div><h2>Your daily brew</h2><p>{daily ? `Take on today’s ${daily.title} challenge.` : 'Try today’s shared café challenge.'}</p></div>
          <Play size={19} aria-hidden="true" />
        </Link>
        <Link href="/passport" className={styles.shortcut}>
          <span className={styles.shortcutIcon}><BookOpen size={27} /></span>
          <div><h2>Game passport</h2><p>See your stamps, badges, and personal bests.</p></div>
          <Trophy size={19} aria-hidden="true" />
        </Link>
      </div>

      {games.length > 0 && <section className={styles.section} aria-labelledby="popular-title">
        <div className={styles.sectionHead}>
          <div className={styles.sectionTitle}><span className={styles.titleIcon}><Flame size={22} /></span><h2 id="popular-title">Popular games</h2></div>
        </div>
        <Tabs defaultValue="All">
          <TabsList className={styles.tabs} aria-label="Popular games by category">
            {['All', ...categories].map(category => <TabsTrigger key={category} value={category} className={styles.tab}>{category}</TabsTrigger>)}
          </TabsList>
          {['All', ...categories].map(category => (
            <TabsContent key={category} value={category}>
              <div className={styles.gameGrid}>
                {games.filter(game => category === 'All' || game.category === category).slice(0, 8).map(game => <GameCard key={game.id} game={game} />)}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </section>}
    </div>
  )
}
