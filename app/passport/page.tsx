import { getGames } from '@/lib/server/catalog'
import { Passport } from '@/components/passport'
import styles from '@/app/play-pages.module.css'
export const dynamic = 'force-dynamic'
export default async function PassportPage() {
  const games = await getGames({ limit: 100 })
  return (
    <div className={styles.page}>
      <Passport games={games} />
    </div>
  )
}
