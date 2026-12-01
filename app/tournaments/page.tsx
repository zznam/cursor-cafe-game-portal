import { TournamentDirector } from '@/components/tournaments-director'
import { getFullCatalog } from '@/lib/server/catalog'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Tournament Director · Cursor Café' }

export default async function TournamentsPage() {
  const games = await getFullCatalog()
  return (
    <TournamentDirector
      games={games.map(({ slug, title }) => ({ slug, title }))}
    />
  )
}
