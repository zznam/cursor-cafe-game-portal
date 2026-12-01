import type { Metadata } from 'next'
import { CollectionsWorkspace } from '@/components/collections-workspace'
import { getFullCatalog } from '@/lib/server/catalog'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Collections & sessions — Cursor Café',
}

export default async function CollectionsPage() {
  const catalog = await getFullCatalog()
  const games = catalog.map(
    ({
      slug,
      title,
      id,
      category,
      mood,
      touch,
      sessionMinutes,
      thumbnailUrl,
    }) => ({
      slug,
      title,
      id,
      category,
      mood,
      touch,
      sessionMinutes,
      thumbnailUrl,
    }),
  )
  return <CollectionsWorkspace games={games} />
}
