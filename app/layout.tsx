import type { Metadata } from 'next'
import localFont from 'next/font/local'
import Link from 'next/link'
import { CafeBrand } from '@/components/cafe-brand'
import { HeaderNav } from '@/components/header-nav'
import { MobileNav } from '@/components/mobile-nav'
import { SearchBar } from '@/components/search-bar'
import { SkipLink } from '@/components/skip-link'
import './globals.css'
import './cafe.css'
import './shell.css'

const outfit = localFont({ src: './fonts/outfit-latin.woff2', weight: '100 900', display: 'swap' })

export const metadata: Metadata = {
  title: 'Cursor Café — The Browser Arcade',
  description: 'Find a browser game for your coffee break. Play arcade classics, take on the daily challenge, and collect stamps in your game passport.',
  openGraph: {
    title: 'Cursor Café — The Browser Arcade',
    description: 'Arcade games, daily challenges, and a passport for your personal bests.',
    type: 'website',
  },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={outfit.className}>
        <SkipLink />
        <div className="portal-shell">
          <header className="site-header">
            <div className="shell-width header-row">
              <CafeBrand />
              <HeaderNav />
              <div className="header-search"><SearchBar /></div>
              <MobileNav />
            </div>
          </header>
          <main id="main-content" tabIndex={-1}>{children}</main>
          <footer className="site-footer">
            <div className="shell-width footer-row">
              <div><CafeBrand /><p>© 2026 Cursor Café. Built with Next.js, Phaser &amp; Neon.</p></div>
              <div className="footer-links" aria-label="More from the café">
                <Link href="/games">All Games</Link>
                <Link href="/daily">Daily Brew</Link>
                <Link href="/desk">Player desk</Link>
                <Link href="/passport">Game Passport</Link>
                <Link href="/favorites">My Favorites</Link>
                <Link href="/contribute">Contribute a Game</Link>
                <Link href="/about">About Us</Link>
                <Link href="/faq">FAQ</Link>
                <Link href="/contact">Contact</Link>
                <a href="https://github.com/zznam/cursor-cafe-game-portal" target="_blank" rel="noopener noreferrer">GitHub</a>
              </div>
            </div>
          </footer>
        </div>
      </body>
    </html>
  )
}
