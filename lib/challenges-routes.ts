import { CAFE_GAMES } from './daily'
import {
  canScore,
  MAX_STAGE_GAMES,
  plan,
  stage,
  type ChallengeGame,
  type Plan,
} from './challenges'
import type { Activity } from './passport'

export function houseRoutes(catalog: ChallengeGame[]) {
  const all = catalog.map((g) => g.slug)
  const genres = new Map<string, string>()
  for (const game of catalog)
    if (!genres.has(game.category)) genres.set(game.category, game.slug)
  // Keep each shareable pool compact while representing the catalog's genres.
  const sampler = [...new Set([...genres.values(), ...all])].slice(
    0,
    MAX_STAGE_GAMES,
  )
  const scorable = all.filter(canScore)
  const dailies = all.filter((slug) => CAFE_GAMES.some((s) => s === slug))
  const routes: { design: Plan; description: string }[] = []
  if (all.length >= 2)
    routes.push({
      design: plan('Opening double', [
        stage('play', [all[0]]),
        stage('play', [all[1]]),
      ]),
      description:
        'Play two arcade stops in order. A new round opens the next stop.',
    })
  if (genres.size >= 3)
    routes.push({
      design: plan('Genre hopper', [stage('categories', sampler, 3)]),
      description: 'Find three different genres in the library.',
    })
  if (all.includes('coffee-connections'))
    routes.push({
      design: plan('Coffee precision', [
        stage('score', ['coffee-connections'], 1, 50),
        stage('best', ['coffee-connections']),
      ]),
      description:
        'Solve a connection in 50 rotations or fewer, then improve on your starting record.',
    })
  if (all.includes('cup-stack'))
    routes.push({
      design: plan(
        'Stack sprint',
        [
          stage('bank', ['cup-stack'], 1, 5),
          stage('combo', ['cup-stack'], 2, 1),
        ],
        15,
      ),
      description:
        'Bank five layers, then stack at least one layer twice in a row. Finish in 15 minutes.',
    })
  if (scorable.length)
    routes.push({
      design: plan(
        'One shot',
        [stage('finish', [scorable[0]]), stage('finish', [scorable[0]])],
        null,
        2,
      ),
      description:
        'Complete two rounds in two attempts. An abandoned start uses an attempt.',
    })
  if (dailies.length)
    routes.push({
      design: plan('Daily regular', [
        stage('daily', dailies),
        stage('days', sampler, 2),
      ]),
      description:
        'Finish a current Daily Brew, then return on two consecutive UTC days.',
    })
  if (all.length >= 2)
    routes.push({
      design: plan('Unstamped stops', [stage('discover', sampler, 2)]),
      description: 'Collect two game stamps you have never earned before.',
    })
  return routes
}

export function archiveRoute(
  date: string,
  catalog: ChallengeGame[],
  today = new Date().toISOString().slice(0, 10),
) {
  const timestamp = Date.parse(date + 'T00:00:00Z')
  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== date ||
    date > today
  )
    throw new Error('Choose today or a valid past UTC date.')
  const all = [...catalog].sort((a, b) => a.slug.localeCompare(b.slug))
  if (!all.length) throw new Error('No games are available for this date.')
  const position = Math.floor(timestamp / 86400000)
  const slots = Math.min(3, all.length)
  const stages = Array.from({ length: slots }, (_, i) => {
    const game = all[(((position + i) % all.length) + all.length) % all.length]
    return stage(i === slots - 1 && canScore(game.slug) ? 'finish' : 'play', [
      game.slug,
    ])
  })
  return plan(`Archive • ${date}`, stages)
}

export function trainingRoute(
  catalog: ChallengeGame[],
  activities: Activity[],
) {
  const counts = new Map<string, number>(),
    seen = new Set<string>()
  for (const entry of activities) {
    if (entry.kind !== 'start' || seen.has(entry.run)) continue
    seen.add(entry.run)
    counts.set(entry.slug, (counts.get(entry.slug) ?? 0) + 1)
  }
  const ranked = [...catalog].sort(
    (a, b) =>
      (counts.get(a.slug) ?? 0) - (counts.get(b.slug) ?? 0) ||
      a.slug.localeCompare(b.slug),
  )
  if (!ranked.length) throw new Error('No games are available for training.')
  const games: ChallengeGame[] = []
  for (const game of ranked) {
    if (!games.some((other) => other.category === game.category))
      games.push(game)
    if (games.length === 3) break
  }
  return plan(
    'Your training route',
    games.map((game) => stage('play', [game.slug])),
  )
}

export function budgetRoute(
  catalog: ChallengeGame[],
  budget: number,
  genre: string,
  touchOnly: boolean,
) {
  if (!Number.isInteger(budget) || budget < 1 || budget > 60)
    throw new Error('Choose a budget of 1–60 minutes.')
  const pool = catalog
    .filter(
      (g) =>
        (!touchOnly || g.touch) &&
        (!genre || g.category === genre) &&
        g.sessionMinutes &&
        g.sessionMinutes > 0,
    )
    .sort(
      (a, b) =>
        a.sessionMinutes! - b.sessionMinutes! || a.slug.localeCompare(b.slug),
    )
  const chosen: ChallengeGame[] = []
  let total = 0
  for (const game of pool) {
    if (total + game.sessionMinutes! > budget || chosen.length >= 8) break
    total += game.sessionMinutes!
    chosen.push(game)
  }
  if (!chosen.length)
    throw new Error(
      'No estimated session fits these choices. Increase the budget or change the filters.',
    )
  return plan(
    `${budget}-minute ${genre || 'arcade'} route`,
    chosen.map((g) => stage('play', [g.slug])),
  )
}
