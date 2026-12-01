import Link from 'next/link'
import { requestTime } from '@/lib/server/request-time'
import { ChevronLeft } from 'lucide-react'
import { getFullCatalog } from '@/lib/server/catalog'
import { DiscoveryDesk } from '@/components/desk/discovery'
import styles from '../desk/desk.module.css'
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Discovery desk — Cursor Café' }
export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ compare?: string | string[] }>
}) {
  const [games, params, asOf] = await Promise.all([
    getFullCatalog(),
    searchParams,
    requestTime(),
  ])
  const catalog = games.map(
    ({
      id,
      slug,
      title,
      category,
      tags,
      mood,
      touch,
      sessionMinutes,
      description,
      thumbnailUrl,
      averageRating,
      totalRatings,
    }) => ({
      id,
      slug,
      title,
      category,
      tags,
      mood,
      touch,
      sessionMinutes,
      description,
      thumbnailUrl,
      averageRating,
      totalRatings,
    }),
  )
  const compare = typeof params.compare === 'string' ? params.compare : ''
  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <Link href="/desk" className={styles.back}>
          <ChevronLeft size={16} />
          Player desk
        </Link>
        <h1>Discovery desk</h1>
        <p>
          Find a cabinet that fits how you play. Your preferences stay in this
          browser.
        </p>
      </div>
      <DiscoveryDesk
        key={compare}
        games={catalog}
        initialCompare={compare}
        asOf={asOf}
      />
    </div>
  )
}
