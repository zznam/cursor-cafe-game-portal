'use client'

import Link from 'next/link'
import styles from '@/app/play-pages.module.css'
import { useEffect, useState } from 'react'
import { Trophy, Medal } from 'lucide-react'
import { getLeaderboard } from '@/lib/api'
import { LeaderboardEntry } from '@/types/game'
import { formatDistanceToNow } from 'date-fns'

interface LeaderboardProps {
  gameId: string
  gameSlug?: string
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="w-8 h-8 rounded-full bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center">
        <Medal className="w-4 h-4 text-amber-800" />
      </div>
    )
  }
  if (rank === 2) {
    return (
      <div className="w-8 h-8 rounded-full bg-gray-400/20 border border-gray-400/40 flex items-center justify-center">
        <Medal className="w-4 h-4 text-slate-600" />
      </div>
    )
  }
  if (rank === 3) {
    return (
      <div className="w-8 h-8 rounded-full bg-orange-600/20 border border-orange-600/40 flex items-center justify-center">
        <Medal className="w-4 h-4 text-orange-800" />
      </div>
    )
  }
  return (
    <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
      <span className="text-xs font-medium text-stone-600">{rank}</span>
    </div>
  )
}

export function Leaderboard({ gameId, gameSlug }: LeaderboardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    async function loadLeaderboard() {
      try {
        const data = await getLeaderboard(gameId, 10)
        setEntries(data)
        setErrorMessage('')
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Leaderboard is unavailable')
      } finally {
        setLoading(false)
      }
    }

    loadLeaderboard()
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail === gameId) void loadLeaderboard()
    }
    window.addEventListener('cafe:leaderboard', refresh)
    return () => window.removeEventListener('cafe:leaderboard', refresh)
  }, [gameId])

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>
        <Trophy size={19} aria-hidden="true" />
        Leaderboard
      </h2>

      <div className={styles.panelBody}>
        {errorMessage ? (
          <p role="alert" className="py-8 text-sm text-red-800">{errorMessage}</p>
        ) : loading ? (
          <div role="status" aria-label="Loading leaderboard" className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-stone-200 border-t-stone-600 rounded-full animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <p className={styles.empty}>
            No scores yet. Be the first!
          </p>
        ) : (
          <ol aria-label="Leaderboard scores" className="max-h-96 overflow-y-auto space-y-2">
            {entries.map((entry, index) => (
              <li
                key={entry.id}
                className={`flex items-center gap-3 p-3 rounded-lg transition-colors hover:bg-stone-100 ${
                  index < 3 ? 'bg-stone-100' : ''
                }`}
              >
                <RankBadge rank={index + 1} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-stone-900 truncate">
                    {entry.username}
                  </p>
                  <p className="text-xs text-stone-600">
                    {formatDistanceToNow(new Date(entry.createdAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-bold text-lg ${
                    index === 0
                      ? 'text-amber-800'
                      : index === 1
                        ? 'text-slate-600'
                        : index === 2
                          ? 'text-orange-800'
                          : 'text-stone-900'
                  }`}>
                    {entry.score.toLocaleString()}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {gameSlug && <Link className={styles.formAction} href={'/scoreboards?view=cabinet&game=' + encodeURIComponent(gameSlug)}>Explore cabinet records</Link>}
      </div>
    </section>
  )
}
