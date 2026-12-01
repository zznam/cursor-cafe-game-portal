'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import type { DailyChallenge } from '@/lib/daily'
import styles from '@/app/play-pages.module.css'
import { usePassport } from '@/hooks/use-passport'
import { dailyStreak } from '@/lib/passport'
const subscribe = () => () => {}
export function DailyIntro({ challenge }: { challenge: DailyChallenge }) {
  const router = useRouter()
  const progress = usePassport()
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const [expired, setExpired] = useState(false)
  useEffect(() => {
    const timer = setInterval(
      () => setExpired(Date.now() >= Date.parse(challenge.nextReset)),
      1000,
    )
    return () => clearInterval(timer)
  }, [challenge.nextReset])
  const day = (challenge.practice ? progress.practiceDays : progress.days)[
    challenge.date
  ]
  const streak = dailyStreak(
    progress.finishedDates,
    new Date().toISOString().slice(0, 10),
  )
  const doneToday = progress.finishedDates.includes(challenge.date)
  return (
    <div className={styles.panelBody}>
      <p>
        {
          {
            'coffee-connections':
              'Complete the connection in as few rotations as possible.',
            'pastry-blocks':
              'Place the shared sequence of 30 pastries and earn the highest score you can. The round ends if the next pastry cannot fit.',
            'cup-stack':
              'Stack up to 30 layers. Height wins first, then remaining width breaks ties.',
            'sugar-orbit':
              'Survive the shared 90-second course for as long as possible.',
          }[challenge.slug]
        }
      </p>
      <div className={styles.record}>
        <h3>Your daily record</h3>
        <p>{day?.best ? `Your best: ${day.best.label}` : 'Finish a round to save your first result.'}
          {day && ` · ${day.attempts} attempts`}
        </p>
        {hydrated && !challenge.practice && (
          <p>{streak.current > 0
            ? `${streak.current}-day streak${doneToday ? '' : ' · finish today to keep it'}`
            : 'Finish today to start a streak.'}</p>
        )}
      </div>
      <p className={styles.detail}>Unlimited retries. Results stay in this browser.</p>
      <p className={styles.detail}>
        Next daily: {hydrated
          ? new Date(challenge.nextReset).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
          : '00:00 UTC'}{hydrated && ' (your local time)'}.
      </p>
      {expired && (
        <p>
          A new challenge is ready. Your current run stays with its original
          date.{' '}
          <button
            className="underline font-bold"
            onClick={() => {
              router.replace('/daily')
              router.refresh()
            }}
          >
            Open the new daily
          </button>
        </p>
      )}
    </div>
  )
}
