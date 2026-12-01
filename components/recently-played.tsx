'use client'

import { useMemo } from 'react'
import { useBrowserStorage } from '@/hooks/use-browser-storage'
import Link from 'next/link'
import { Clock, Play } from 'lucide-react'
import styles from '@/app/home.module.css'
import {
  RecentlyPlayedItem,
} from '@/lib/recently-played'

function timeAgo(dateStr: string): string {
  const seconds = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 1000
  )

  if (seconds < 60) return 'just now'

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`

  const months = Math.floor(days / 30)
  return `${months}mo ago`
}

export function RecentlyPlayed() {
  const stored = useBrowserStorage('recently_played')
  const items = useMemo<RecentlyPlayedItem[]>(() => {
    try {
      const parsed: unknown = JSON.parse(stored || '[]')
      return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.slug === 'string' && typeof item.title === 'string' && !Number.isNaN(Date.parse(item.playedAt))).slice(0, 4) : []
    } catch { return [] }
  }, [stored])

  if (items.length === 0) return null

  return (
    <section className={styles.section} aria-labelledby="recent-heading">
      <div className={styles.sectionHead}>
        <div className={styles.sectionTitle}>
          <span className={styles.titleIcon}><Clock size={21} /></span>
          <h2 id="recent-heading">Recently played</h2>
        </div>
      </div>
      <div className={styles.gameGrid}>
        {items.map(item => (
          <Link key={item.slug} href={`/games/${item.slug}`} className={styles.recentLink}>
            <Play size={18} aria-hidden="true" />
            <span><strong>{item.title}</strong><small>{timeAgo(item.playedAt)}</small></span>
          </Link>
        ))}
      </div>
    </section>
  )
}
