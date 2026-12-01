import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { requestTime } from '@/lib/server/request-time'
import { PlayJournal } from '@/components/desk/journal'
import styles from '../desk/desk.module.css'
export const metadata = { title: 'Play journal — Cursor Café' }
export default async function JournalPage() {
  const asOf = await requestTime()
  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <Link className={styles.back} href="/desk">
          <ChevronLeft size={16} />
          Player desk
        </Link>
        <h1>Play journal</h1>
        <p>
          Your rounds, notes, and personal records on this browser. Dates use
          UTC to match the daily challenge.
        </p>
      </div>
      <PlayJournal asOf={asOf} />
    </div>
  )
}
