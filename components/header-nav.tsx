'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookOpen, Coffee, Gamepad2, Heart, House } from 'lucide-react'

export const primaryLinks = [
  { href: '/', label: 'Home', icon: House },
  { href: '/games', label: 'All Games', icon: Gamepad2 },
  { href: '/daily', label: 'Daily Brew', icon: Coffee },
  { href: '/passport', label: 'Passport', icon: BookOpen },
  { href: '/favorites', label: 'Favorites', icon: Heart },
]

export function isActivePath(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export function HeaderNav() {
  const pathname = usePathname() ?? '/'
  return (
    <nav className="desktop-nav" aria-label="Main navigation">
      {primaryLinks.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={isActivePath(pathname, href) ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
