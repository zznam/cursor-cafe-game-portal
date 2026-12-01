import Link from 'next/link'
import Image from 'next/image'
import styles from './desk.module.css'
export const metadata = { title: 'Player desk — Cursor Café' }
const stations = [
  {
    href: '/collections',
    title: 'Collections',
    text: 'Build shelves of games and plan a session for the time you have.',
    cover: '/art/covers/pastry-blocks.webp',
  },
  {
    href: '/challenges',
    title: 'Challenge studio',
    text: 'Design multi-stage runs and track your progress as you play.',
    cover: '/art/covers/breakout.webp',
  },
  {
    href: '/discover',
    title: 'Discovery desk',
    text: 'Train your game recommendations, compare cabinets, and find something new.',
    cover: '/art/covers/asteroid-sweeper.webp',
  },
  {
    href: '/journal',
    title: 'Play journal',
    text: 'Revisit rounds, compare scores, and take your play history with you.',
    cover: '/art/covers/coffee-connections.webp',
  },
]
export default function DeskPage() {
  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1>Player desk</h1>
        <p>
          Plan your next round or take a closer look at the games you’ve played.
        </p>
      </div>
      <div className={styles.tileGallery}>
        {stations.map(({ href, title, text, cover }) => (
          <Link className={styles.tileStation} href={href} key={href}>
            <div className={styles.tileArt}>
              <Image
                src={cover}
                alt=""
                fill
                unoptimized
                sizes="(min-width: 1000px) 285px, (min-width: 620px) 45vw, 88px"
              />
            </div>
            <div className={styles.tileCaption}>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
