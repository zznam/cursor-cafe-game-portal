import { hashSeed } from './daily'
import type { Activity } from './passport'
import type { GameMetadata } from '@/types/game'

export type DiscoveryGame = Pick<
  GameMetadata,
  | 'slug'
  | 'id'
  | 'title'
  | 'category'
  | 'tags'
  | 'mood'
  | 'touch'
  | 'sessionMinutes'
  | 'description'
  | 'thumbnailUrl'
  | 'averageRating'
  | 'totalRatings'
>
export type Vote = { winner: string; loser: string }
export function readVotes(
  entries: ReadonlyMap<string, string>,
  catalog: DiscoveryGame[],
): Vote[] {
  const valid = new Set(catalog.map((game) => game.slug))
  return [...entries.values()].flatMap((value) => {
    try {
      const v = JSON.parse(value)
      return valid.has(v.winner) && valid.has(v.loser) && v.winner !== v.loser
        ? [{ winner: v.winner, loser: v.loser }]
        : []
    } catch {
      return []
    }
  })
}

export function sharedTraits(a: DiscoveryGame, b: DiscoveryGame) {
  const tags = a.tags.filter((t) => b.tags.includes(t))
  const sameCategory = a.category === b.category
  const sameMood = Boolean(a.mood && a.mood === b.mood)
  const sameLength = Boolean(
    a.sessionMinutes &&
    b.sessionMinutes &&
    Math.abs(a.sessionMinutes - b.sessionMinutes) <= 1,
  )
  return {
    score:
      (sameCategory ? 6 : 0) +
      Math.min(4, tags.length) * 3 +
      (sameMood ? 2 : 0) +
      (sameLength ? 1 : 0),
    reasons: [
      ...(sameCategory ? [a.category] : []),
      ...tags,
      ...(sameMood ? [a.mood!] : []),
      ...(sameLength ? ['similar length'] : []),
    ],
  }
}

export function playHistory(activities: Activity[]) {
  const plays = new Map<string, { count: number; last: number }>()
  const seen = new Set<string>()
  for (const event of activities) {
    if (event.kind !== 'start' || seen.has(event.run)) continue
    seen.add(event.run)
    const previous = plays.get(event.slug)
    plays.set(event.slug, {
      count: (previous?.count ?? 0) + 1,
      last: Math.max(previous?.last ?? 0, Date.parse(event.at)),
    })
  }
  return plays
}

export function eligibleGames(
  catalog: DiscoveryGame[],
  touch: boolean,
  minutes: number,
  hidden: ReadonlyMap<string, string>,
  now: number,
) {
  return catalog.filter(
    (game) =>
      (!touch || game.touch) &&
      (!minutes ||
        (game.sessionMinutes !== undefined &&
          game.sessionMinutes <= minutes)) &&
      !(Number(hidden.get(game.slug)) > now),
  )
}

export function recommendations(
  pool: DiscoveryGame[],
  catalog: DiscoveryGame[],
  history: ReturnType<typeof playHistory>,
  favorites: Set<string>,
  votes: Vote[],
) {
  const opinion = new Map<string, number>()
  for (const vote of votes) {
    opinion.set(vote.winner, (opinion.get(vote.winner) ?? 0) + 2)
    opinion.set(vote.loser, (opinion.get(vote.loser) ?? 0) - 2)
  }
  const sources = catalog
    .map((game) => ({
      game,
      weight:
        Math.min(4, history.get(game.slug)?.count ?? 0) +
        (favorites.has(game.id) ? 5 : 0) +
        Math.max(-6, Math.min(6, opinion.get(game.slug) ?? 0)),
    }))
    .filter((s) => s.weight !== 0)
  return pool
    .map((game) => {
      let score = 0,
        strongest = 0
      let reason = history.has(game.slug)
        ? 'Previously played'
        : 'New to your passport'
      for (const source of sources) {
        const related = sharedTraits(game, source.game)
        const contribution = related.score * source.weight
        score += contribution
        if (source.game.slug !== game.slug && contribution > strongest) {
          strongest = contribution
          reason = `Shares ${related.reasons[0]} with ${source.game.title}`
        }
      }
      if (!history.has(game.slug)) score += 4
      if (favorites.has(game.id) && strongest === 0)
        reason = 'Saved in your favorites'
      return { game, score, reason }
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.game.averageRating - a.game.averageRating ||
        a.game.title.localeCompare(b.game.title),
    )
}

export function nextDuel(catalog: DiscoveryGame[], votes: Vote[]) {
  const encountered = new Set(
    votes.map((v) => [v.winner, v.loser].sort().join('/')),
  )
  const exposure = new Map<string, number>()
  for (const { winner, loser } of votes)
    for (const slug of [winner, loser])
      exposure.set(slug, 1 + (exposure.get(slug) ?? 0))
  const ordered = catalog
    .slice()
    .sort(
      (a, b) =>
        (exposure.get(a.slug) ?? 0) - (exposure.get(b.slug) ?? 0) ||
        a.slug.localeCompare(b.slug),
    )
  for (const [index, a] of ordered.entries()) {
    const remaining = ordered
      .slice(index + 1)
      .filter((b) => !encountered.has([a.slug, b.slug].sort().join('/')))
    const b = remaining.find((g) => g.category !== a.category) ?? remaining[0]
    if (b) return [a, b] as const
  }
  return undefined
}

export function discoveryDraw(
  pool: DiscoveryGame[],
  day: string,
  drawn: ReadonlySet<string>,
) {
  return pool
    .filter((game) => !drawn.has(game.slug))
    .sort(
      (a, b) =>
        hashSeed(day + ':' + a.slug) - hashSeed(day + ':' + b.slug) ||
        a.slug.localeCompare(b.slug),
    )[0]
}

export function compareSlugs(raw: string, catalog: DiscoveryGame[]) {
  const values = new Set(raw.split(','))
  const bySlug = new Map(catalog.map((game) => [game.slug, game]))
  return [...values].flatMap((slug) => bySlug.get(slug) ?? []).slice(0, 3)
}

export function rediscover(
  pool: DiscoveryGame[],
  history: ReturnType<typeof playHistory>,
  now: number,
  days: number,
) {
  return pool
    .flatMap((game) => {
      const entry = history.get(game.slug)
      return entry && now - entry.last >= days * 86_400_000
        ? [{ game, ...entry }]
        : []
    })
    .sort((a, b) => a.last - b.last || b.count - a.count)
}

export function cabinetCoverage(
  catalog: DiscoveryGame[],
  history: ReturnType<typeof playHistory>,
) {
  const map = new Map<
    string,
    { total: number; seen: number; unplayed: DiscoveryGame[] }
  >()
  for (const game of catalog) {
    const row = map.get(game.category) ?? { total: 0, seen: 0, unplayed: [] }
    row.total++
    if (history.has(game.slug)) row.seen++
    else row.unplayed.push(game)
    map.set(game.category, row)
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
}
