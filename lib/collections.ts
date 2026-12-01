import { z } from 'zod'
import type { GameMetadata } from '@/types/game'
import type { Activity } from './passport'

export type ShelfGame = Pick<
  GameMetadata,
  | 'id'
  | 'slug'
  | 'title'
  | 'category'
  | 'mood'
  | 'sessionMinutes'
  | 'touch'
  | 'thumbnailUrl'
>
const slug = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const name = z.string().trim().min(1).max(64)
const rulesSchema = z
  .object({
    category: z.string().min(1).max(40).optional(),
    mood: z.enum(['Relaxed', 'Focused', 'Energetic']).optional(),
    maxMinutes: z.number().int().min(1).max(120).optional(),
    touch: z.literal(true).optional(),
    unplayed: z.literal(true).optional(),
  })
  .strict()
export type ShelfRules = z.infer<typeof rulesSchema>
const manual = z
  .object({
    version: z.literal(1),
    name,
    kind: z.literal('manual'),
    slugs: z.array(slug).max(500),
  })
  .strict()
const smart = z
  .object({
    version: z.literal(1),
    name,
    kind: z.literal('smart'),
    rules: rulesSchema.refine(
      (rules) => Object.values(rules).some(Boolean),
      'Choose a smart shelf rule.',
    ),
  })
  .strict()
export const recipeSchema = z.discriminatedUnion('kind', [manual, smart])
export type Recipe = z.infer<typeof recipeSchema>
const identity = { id: z.uuid(), archived: z.boolean() }
export const shelfSchema = z.discriminatedUnion('kind', [
  manual.extend(identity),
  smart.extend(identity),
])
export type Shelf = z.infer<typeof shelfSchema>

const stepSchema = z.object({
  slug,
  title: z.string().min(1).max(160),
  minutes: z.number().int().min(0).max(240),
  launchedAt: z.iso.datetime().optional(),
  skipped: z.boolean().optional(),
})
export const sessionSchema = z.object({
  id: z.uuid(),
  shelfId: z.uuid(),
  title: name,
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime().optional(),
  steps: z.array(stepSchema).min(1).max(500),
})
export type Session = z.infer<typeof sessionSchema>
export type SessionStep = z.infer<typeof stepSchema>
export interface Library {
  shelves: Shelf[]
  sessions: Session[]
}
export const emptyLibrary: Library = { shelves: [], sessions: [] }

export function unique(slugs: string[]) {
  return [...new Set(slugs)]
}

export function matches(
  game: ShelfGame,
  rules: ShelfRules,
  played: ReadonlySet<string>,
  search = '',
) {
  return (
    (!rules.category || game.category === rules.category) &&
    (!rules.mood || game.mood === rules.mood) &&
    (!rules.maxMinutes ||
      (game.sessionMinutes !== undefined &&
        game.sessionMinutes <= rules.maxMinutes)) &&
    (!rules.touch || game.touch === true) &&
    (!rules.unplayed || !played.has(game.slug)) &&
    game.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
  )
}

export function shelfSlugs(
  shelf: Recipe,
  games: ShelfGame[],
  played: ReadonlySet<string>,
): string[] {
  if (shelf.kind === 'manual') return unique(shelf.slugs)
  return games
    .filter((game) => matches(game, shelf.rules, played))
    .map((game) => game.slug)
}

export function fromFavorites(raw: string, games: ShelfGame[]) {
  let ids: unknown
  try {
    ids = JSON.parse(raw || '[]')
  } catch {
    return []
  }
  if (!Array.isArray(ids)) return []
  const byId = new Map(games.map((game) => [game.id, game.slug]))
  return unique(ids.flatMap((id) => byId.get(id) ?? []))
}

export function move(slugs: string[], target: string, delta: number) {
  const from = slugs.indexOf(target)
  const to = from + delta
  if (from < 0 || to < 0 || to >= slugs.length) return slugs
  const copy = [...slugs]
  copy.splice(from, 1)
  copy.splice(to, 0, target)
  return copy
}

export function recipeFor(shelf: Shelf): Recipe {
  return shelf.kind === 'manual'
    ? { version: 1, kind: 'manual', name: shelf.name, slugs: shelf.slugs }
    : { version: 1, kind: 'smart', name: shelf.name, rules: shelf.rules }
}

export function parseRecipe(text: string): Recipe {
  if (text.length > 64000)
    throw new Error('Recipe is too large (64 KB maximum).')
  try {
    const recipe = recipeSchema.parse(JSON.parse(text))
    return recipe.kind === 'manual'
      ? { ...recipe, slugs: unique(recipe.slugs) }
      : recipe
  } catch {
    throw new Error(
      'Use a version 1 collection recipe with a name and valid games or rules.',
    )
  }
}

function normalized(name: string) {
  return name.trim().toLocaleLowerCase()
}
export function distinctName(shelves: Shelf[], proposed: string) {
  const base = proposed.trim().slice(0, 64)
  const used = new Set(shelves.map((shelf) => normalized(shelf.name)))
  if (!used.has(normalized(base))) return base
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`
    const candidate = base.slice(0, 64 - suffix.length) + suffix
    if (!used.has(normalized(candidate))) return candidate
  }
}

export function importRecipe(shelves: Shelf[], recipe: Recipe, id: string) {
  const originalName = normalized(recipe.name)
  const hasOriginal = shelves.some(
    (shelf) => normalized(shelf.name) === originalName,
  )
  const same = shelves.find((shelf) => {
    const existingName = normalized(shelf.name)
    // A type/rule conflict may have given an earlier import a numbered name.
    const suffix = existingName.match(/ \(\d+\)$/)?.[0]
    const equivalentName =
      existingName === originalName ||
      (hasOriginal &&
        suffix &&
        existingName === originalName.slice(0, 64 - suffix.length) + suffix)
    return (
      equivalentName &&
      shelf.kind === recipe.kind &&
      (shelf.kind === 'manual' ||
        (recipe.kind === 'smart' &&
          JSON.stringify(rulesSchema.parse(shelf.rules)) ===
            JSON.stringify(rulesSchema.parse(recipe.rules))))
    )
  })
  if (same) {
    const updated =
      same.kind === 'manual' && recipe.kind === 'manual'
        ? {
            ...same,
            archived: false,
            slugs: unique([...same.slugs, ...recipe.slugs]),
          }
        : { ...same, archived: false }
    if (updated.kind === 'manual' && updated.slugs.length > 500)
      throw new Error('The merged collection exceeds 500 games.')
    return {
      shelves: shelves.map((shelf) => (shelf.id === same.id ? updated : shelf)),
      id: same.id,
      merged: true,
    }
  }
  const item: Shelf = {
    ...recipe,
    name: distinctName(shelves, recipe.name),
    id,
    archived: false,
  }
  return { shelves: [...shelves, item], id, merged: false }
}

export function compareShelves(left: string[], right: string[]) {
  const a = new Set(left),
    b = new Set(right)
  return {
    shared: [...a].filter((slug) => b.has(slug)),
    onlyLeft: [...a].filter((slug) => !b.has(slug)),
    onlyRight: [...b].filter((slug) => !a.has(slug)),
  }
}

export function searchShelves(
  shelves: Shelf[],
  games: ShelfGame[],
  played: ReadonlySet<string>,
  query: string,
) {
  const needle = normalized(query)
  const titles = new Map(
    games.map((game) => [game.slug, normalized(game.title)]),
  )
  return shelves.filter(
    (shelf) =>
      normalized(shelf.name).includes(needle) ||
      shelfSlugs(shelf, games, played).some((slug) =>
        (titles.get(slug) ?? slug).includes(needle),
      ),
  )
}

// Bounded 0/1 knapsack: maximize occupied minutes, then the number of different games.
// Each key retains the first shelf-order combination with that duration and count.
export function fitBudget(games: ShelfGame[], minutes: number, rounds: number) {
  const budget = Math.max(0, Math.min(120, Math.floor(minutes)))
  const cap = Math.max(0, Math.min(12, Math.floor(rounds)))
  const plans = new Map<number, Map<number, ShelfGame[]>>([
    [0, new Map([[0, []]])],
  ])
  for (const game of games) {
    const duration = game.sessionMinutes
    if (!duration || duration <= 0 || duration > budget) continue
    for (let count = cap - 1; count >= 0; count--) {
      const ways = plans.get(count)
      if (!ways) continue
      const next = plans.get(count + 1) ?? new Map<number, ShelfGame[]>()
      for (const [used, picks] of ways) {
        const sum = used + duration
        if (sum <= budget && !next.has(sum)) next.set(sum, [...picks, game])
      }
      plans.set(count + 1, next)
    }
  }
  let best: ShelfGame[] = []
  let used = 0
  for (const ways of plans.values()) {
    for (const [minutes, games] of ways) {
      if (minutes > used || (minutes === used && games.length > best.length)) {
        best = games
        used = minutes
      }
    }
  }
  return best
}

export function shuffled<T extends { slug: string }>(
  items: T[],
  lastFirst?: string,
  random = Math.random,
) {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i--) {
    const pick = Math.floor(random() * (i + 1))
    ;[next[i], next[pick]] = [next[pick], next[i]]
  }
  if (next.length > 1 && next[0].slug === lastFirst)
    [next[0], next[1]] = [next[1], next[0]]
  return next
}

export function newSession(
  shelfId: string,
  title: string,
  games: Pick<ShelfGame, 'slug' | 'title' | 'sessionMinutes'>[],
  id: string,
  at: string,
): Session {
  const steps = games.map((game) => ({
    slug: game.slug,
    title: game.title,
    minutes: game.sessionMinutes ?? 0,
  }))
  return sessionSchema.parse({ id, shelfId, title, startedAt: at, steps })
}

export function sessionReport(session: Session, events: Activity[]) {
  const startsByGame = new Map<string, Map<string, Activity>>()
  const results = new Map<string, Activity>()
  const windowStart = Date.parse(session.startedAt)
  const windowEnd = session.endedAt ? Date.parse(session.endedAt) : Infinity
  for (const event of events) {
    const at = Date.parse(event.at)
    if (at < windowStart || at > windowEnd) continue
    if (event.kind === 'result') {
      if (event.result) results.set(event.run, event)
    } else {
      const starts = startsByGame.get(event.slug) ?? new Map<string, Activity>()
      starts.set(event.run, event)
      startsByGame.set(event.slug, starts)
    }
  }
  const rows = session.steps.map((step) => {
    const begins = step.launchedAt ? Date.parse(step.launchedAt) : Infinity
    const starts = [...(startsByGame.get(step.slug)?.values() ?? [])].filter(
      (event) => Date.parse(event.at) >= begins,
    )
    const scores = starts.flatMap((start) => {
      const result = results.get(start.run)
      return result?.slug === step.slug &&
        Date.parse(result.at) >= Date.parse(start.at) &&
        result.result
        ? [result.result]
        : []
    })
    return { ...step, plays: starts.length, scores }
  })
  return {
    rows,
    next: rows.find((step) => !step.plays && !step.skipped),
    played: rows.filter((step) => step.plays).length,
    skipped: rows.filter((step) => step.skipped && !step.plays).length,
    rounds: rows.reduce((sum, step) => sum + step.plays, 0),
    finishes: rows.reduce((sum, step) => sum + step.scores.length, 0),
  }
}

export function changeQueue(
  session: Session,
  slug: string,
  action: 'launch' | 'skip' | 'defer',
  at: string,
): Session {
  if (session.endedAt) return session
  const step = session.steps.find((step) => step.slug === slug)
  if (!step) return session
  if (action === 'defer')
    return {
      ...session,
      steps: [...session.steps.filter((item) => item.slug !== slug), step],
    }
  const changed =
    action === 'launch'
      ? { ...step, launchedAt: step.launchedAt ?? at }
      : { ...step, skipped: true }
  return {
    ...session,
    steps: session.steps.map((item) => (item.slug === slug ? changed : item)),
  }
}
