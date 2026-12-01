import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { Github } from '@/components/brand-icons'
import styles from '../support.module.css'

const repository = 'https://github.com/zznam/cursor-cafe-game-portal'

export const metadata: Metadata = {
  title: 'Contribute your game — Cursor Café',
  description: 'Package your Phaser game, test it locally, and share it with the Cursor Café community.',
}

const sections = [
  ['fork', 'Fork the repository'],
  ['package', 'Create a game package'],
  ['catalog', 'Seed the catalog'],
  ['submit', 'Submit a pull request'],
  ['guidelines', 'Game guidelines'],
]

export default function ContributePage() {
  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>Contribute your game</h1>
        <p>Bring your Phaser game to the café. A game package, a local playtest, and a pull request are all it takes to submit it for review.</p>
        <div className={styles.actions}>
          <a className="action-primary" href={`${repository}/fork`}><Github width={18} height={18} aria-hidden="true" /> Fork on GitHub</a>
          <a className="action-secondary" href={repository}>View repository</a>
        </div>
      </header>
      <div className={styles.columns}>
        <nav className={styles.rail} aria-labelledby="guide-nav">
          <h2 id="guide-nav">In this guide</h2>
          <div className={styles.railLinks}>
            {sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </div>
        </nav>
        <div className={styles.step}>
          <section className={styles.section} id="fork">
            <h2>1. Fork the repository</h2>
            <p>Create a fork on GitHub, then clone it locally. Replace YOUR-USERNAME with your GitHub username.</p>
            <pre tabIndex={0} aria-label="Clone your fork"><code>git clone https://github.com/YOUR-USERNAME/cursor-cafe-game-portal.git</code></pre>
          </section>
          <section className={styles.section} id="package">
            <h2>2. Create a game package</h2>
            <p>Create <code>games/your-game-name/</code>. Include an <code>index.ts</code> with your metadata and game factory, any scenes and assets your game needs, and a README describing the controls. Place the catalog thumbnail in <code>public/games/your-game-name/</code>.</p>
            <details className={styles.example}>
              <summary>View a game module example <ChevronDown aria-hidden="true" /></summary>
              <pre tabIndex={0} aria-label="Example game module"><code>{`import Phaser from 'phaser'
import { GameScene } from './scenes/game-scene'

export default {
  metadata: {
    slug: 'your-game-name',
    title: 'Your Game Title',
    description: 'What players will do',
    thumbnailUrl: '/games/your-game-name/thumbnail.png',
    category: 'Arcade',
    tags: ['arcade'],
    developerName: 'Your Name',
    packageName: 'your-game-name',
    version: '1.0.0'
  },
  createGame: (containerId: string) => new Phaser.Game({
    type: Phaser.AUTO,
    parent: containerId,
    width: 800,
    height: 600,
    scene: [GameScene]
  })
}`}</code></pre>
            </details>
            <p>See the <a href={`${repository}/blob/main/GAME_INTEGRATION.md`} className={styles.textLink}>game integration guide</a> for scoring, analytics, and reporting a finished round.</p>
          </section>
          <section className={styles.section} id="catalog">
            <h2>3. Seed the catalog</h2>
            <p>With your local PostgreSQL database configured, run the migrations and seed the catalog. The seed reads the metadata from your game package.</p>
            <pre tabIndex={0} aria-label="Local catalog commands"><code>{`npm run db:migrate
npm run db:seed`}</code></pre>
          </section>
          <section className={styles.section} id="submit">
            <h2>4. Submit a pull request</h2>
            <p>Play the game locally, then <a href={`${repository}/compare`} className={styles.textLink}>open a pull request</a>. Include the following items.</p>
            <ul>
              <li>Your game package, assets, and documentation.</li>
              <li>Any database migrations or setup instructions it needs.</li>
              <li>Screenshots, a short gameplay description, and the controls you tested.</li>
            </ul>
          </section>
          <section id="guidelines" className={`${styles.section} ${styles.panel}`}>
            <h2>Game guidelines</h2>
            <ul>
              <li>Use the Phaser version installed in the project and follow its code style.</li>
              <li>Make games family-friendly and appropriate for all players.</li>
              <li>Use artwork and audio you have permission to share, and credit their creators.</li>
              <li>Optimize assets for the web and test your controls across screen sizes.</li>
            </ul>
            <p>Have a question? Read the <Link href="/faq#contributing" className={styles.textLink}>contributor FAQ</Link>.</p>
          </section>
        </div>
      </div>
    </div>
  )
}
