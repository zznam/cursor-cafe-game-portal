import Link from 'next/link'
import { Coffee } from 'lucide-react'
import { dailyChallenge } from '@/lib/daily'
import { getGameBySlug } from '@/lib/server/catalog'
import { GamePlayer } from '@/components/game-player'
import { gameCoverUrl } from '@/lib/game-cover'
import { GAME_CONTROLS } from '@/lib/game-controls'
import { DailyIntro } from '@/components/daily-intro'
import styles from '@/app/play-pages.module.css'

export const dynamic = 'force-dynamic'

function DailyUnavailable({ invalidDate = false }: { invalidDate?: boolean }) {
  return (
    <div className={styles.page}>
      <div className={styles.notice}>
        <Coffee size={32} aria-hidden="true" />
        <h1 className={styles.sectionTitle}>{invalidDate ? 'Choose a valid challenge date' : 'The daily is brewing'}</h1>
        <p>{invalidDate ? 'Choose today or a past date to play a challenge.' : 'Today’s game is unavailable. Pick a game from the library while it brews.'}</p>
        <Link className={styles.formAction} href={invalidDate ? '/daily' : '/games'}>
          {invalidDate ? 'Play today’s daily' : 'Browse games'}
        </Link>
      </div>
    </div>
  )
}

export default async function DailyPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const { date } = await searchParams
  let challenge
  try {
    challenge = dailyChallenge(date)
  } catch {
    return <DailyUnavailable invalidDate />
  }
  const game = await getGameBySlug(challenge.slug)
  if (!game) return <DailyUnavailable />

  return (
    <div className={styles.page}>
      <header className={styles.dailyHeading}>
        <div>
          <p className={styles.micro}><Coffee size={17} aria-hidden="true" /> {challenge.practice ? 'Past challenge · practice' : 'Today’s shared challenge'}</p>
          <h1>Daily brew</h1>
        </div>
        <time className={styles.date} dateTime={challenge.date}>
          {new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(challenge.date))}
        </time>
      </header>
      <div className={styles.dailyGrid}>
        <div className="min-w-0">
          <GamePlayer key={challenge.date} packageName={game.packageName} gameId={game.id}
            gameSlug={game.slug} title={game.title} category={game.category} cover={gameCoverUrl(game)}
            daily={challenge} controls={GAME_CONTROLS[game.slug]?.controls} />
        </div>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>{game.title}</h2>
          <DailyIntro key={challenge.date} challenge={challenge} />
          <div className={styles.dailyFooter}>
            <Link href="/passport">Visit your passport</Link>
            <Link href={`/games/${game.slug}`}>Try a fresh normal round</Link>
          </div>
        </section>
      </div>
    </div>
  )
}
