import type { Metadata } from 'next'
import Link from 'next/link'
import { countGames } from '@/lib/server/catalog'
import { GAME_CATEGORIES } from '@/types/game'
import styles from '../support.module.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'About — Cursor Café',
  description: 'Discover the browser games, community, and open-source tools behind Cursor Café.',
}

const technologies = [
  ['Next.js', 'React framework for the portal'],
  ['Phaser', 'Browser game engine'],
  ['Neon', 'Hosted PostgreSQL database'],
  ['TypeScript', 'Typed game and application code'],
  ['Tailwind CSS', 'Interface styling'],
  ['Vercel', 'Web hosting and deployment'],
]

export default async function AboutPage() {
  const gameCount = await countGames()
  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>About Cursor Café</h1>
        <p>A free, open-source arcade for the minutes between things. Pick a game and play right in your browser.</p>
        <div className={styles.actions}>
          <Link href="/games" className="action-primary">Browse games</Link>
          <Link href="/contribute" className="action-secondary">Contribute a game</Link>
        </div>
      </header>
      <div className={styles.columns}>
        <dl className={styles.stats} aria-label="The café at a glance">
          <div><dt>Games</dt><dd>{gameCount}</dd></div>
          <div><dt>Categories</dt><dd>{GAME_CATEGORIES.length}</dd></div>
          <div><dt>Leaderboards</dt><dd>Live</dd></div>
          <div><dt>License</dt><dd>MIT</dd></div>
        </dl>
        <div>
          <section className={styles.section}>
            <h2>Why the café exists</h2>
            <p>We wanted a place where anyone could try a handcrafted game with a single click. You can play as a guest, find a game for your device, then come back for a daily challenge or another shot at your best score.</p>
            <p>Players help shape the collection through ratings, comments, and leaderboards. Developers can build a game, share what they learned, and contribute the source for others to explore.</p>
          </section>
          <section className={styles.section}>
            <h2>Built with</h2>
            <dl className={styles.techList}>
              {technologies.map(([name, description]) => (
                <div key={name}><dt>{name}</dt><dd>{description}</dd></div>
              ))}
            </dl>
          </section>
          <section className={`${styles.panel} ${styles.section}`}>
            <h2>Inside the project</h2>
            <p>Browse the <a className={styles.textLink} href="https://github.com/zznam/cursor-cafe-game-portal">source on GitHub</a> to see how the games work, or visit the <Link className={styles.textLink} href="/faq">help center</Link> for questions about playing and contributing.</p>
          </section>
        </div>
      </div>
    </div>
  )
}
