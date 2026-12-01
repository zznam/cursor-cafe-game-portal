import { challengeChoices } from '@/lib/challenges'
import { getFullCatalog } from '@/lib/server/catalog'
import { ChallengeStudio } from '@/components/challenges-studio'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Challenge Studio · Cursor Café' }

export default async function ChallengesPage() {
  const games = await getFullCatalog()
  const choices = games.map(
    ({ slug, title, category, touch, sessionMinutes }) => ({
      slug,
      title,
      category,
      touch,
      sessionMinutes,
    }),
  )
  return <ChallengeStudio games={challengeChoices(choices)} />
}
