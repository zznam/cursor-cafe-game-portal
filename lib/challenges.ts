import { z } from 'zod'
import { CAFE_GAMES, isBetter, type GameResult } from './daily'
import { LOWER_IS_BETTER } from './game-score'
import type { Activity } from './passport'
import type { GameMetadata } from '../types/game'

export type ChallengeGame = Pick<
  GameMetadata,
  'slug' | 'category' | 'title' | 'touch' | 'sessionMinutes'
>
/** Labels are local to Studio; portable blueprints and game links always use the slug. */
export function challengeChoices(catalog: ChallengeGame[]): ChallengeGame[] {
  const titles = new Map<string, number>()
  const pairs = new Map<string, number>()
  for (const game of catalog) {
    const name = game.title.trim().toLowerCase()
    const pair = JSON.stringify([name, game.category])
    titles.set(name, (titles.get(name) ?? 0) + 1)
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1)
  }
  return catalog.map((game) => {
    const name = game.title.trim().toLowerCase()
    if (titles.get(name) === 1) return game
    const sameCategory =
      (pairs.get(JSON.stringify([name, game.category])) ?? 0) > 1
    const title = sameCategory
      ? `${game.title} · ${game.category} (${game.slug})`
      : `${game.title} · ${game.category}`
    return { ...game, title }
  })
}

export const RULES = {
  play: 'Start rounds',
  finish: 'Finish rounds',
  score: 'Hit a score target',
  categories: 'Try different genres',
  days: 'Play consecutive UTC days',
  best: 'Set a personal best',
  bank: 'Bank a total score',
  combo: 'Hit a target in consecutive finishes',
  daily: 'Finish a Daily Brew',
  discover: 'Discover unplayed games',
} as const
export type Rule = keyof typeof RULES

export const MAX_STAGE_GAMES = 40
const slugSchema = z.string().regex(/^[a-z0-9-]{1,80}$/)
const stageSchema = z
  .object({
    rule: z.enum(Object.keys(RULES) as [Rule, ...Rule[]]),
    games: z.array(slugSchema).min(1).max(MAX_STAGE_GAMES),
    count: z.number().int().min(1).max(100),
    target: z.number().int().min(0).max(1000000000),
  })
  .strict()
const planSchema = z
  .object({
    version: z.literal(1),
    title: z.string().trim().min(1).max(80),
    stages: z.array(stageSchema).min(1).max(8),
    minutes: z.number().int().min(1).max(10080).nullable(),
    attempts: z.number().int().min(1).max(1000).nullable(),
  })
  .strict()
export type Stage = z.infer<typeof stageSchema>
export type Plan = z.infer<typeof planSchema>
const instant = z.number().int().nonnegative().max(8640000000000000)
const resultSchema = z.object({
  score: z.number().nonnegative(),
  secondary: z.number().optional(),
  label: z.string().max(120),
})
export const runSchema = z
  .object({
    id: z.uuid(),
    plan: planSchema,
    started: instant,
    first: z.number().int().min(0).max(7),
    skip: z.array(z.string().max(100)),
    visited: z.array(slugSchema),
    bests: z.record(slugSchema, resultSchema),
    ghost: z.array(instant).max(8).optional(),
  })
  .refine((run) => run.first < run.plan.stages.length)
export type Run = z.infer<typeof runSchema>
export function stage(
  rule: Rule,
  games: string[],
  count = 1,
  target = 0,
): Stage {
  return { rule, games, count, target }
}
export function plan(
  title: string,
  stages: Stage[],
  minutes: number | null = null,
  attempts: number | null = null,
): Plan {
  return { version: 1, title, stages, minutes, attempts }
}
const resultRules = new Set<Rule>([
  'finish',
  'score',
  'best',
  'bank',
  'combo',
  'daily',
])
const scoreless = new Set(['drift-king-2d', 'neon-pong-pvp'])
export function canScore(slug: string) {
  return !scoreless.has(slug)
}
export function validatePlan(input: unknown, catalog: ChallengeGame[]): Plan {
  const parsed = planSchema.safeParse(input)
  if (!parsed.success)
    throw new Error(
      'Give the route a title and 1–8 valid stages. Check your counts, targets and limits.',
    )
  const design = parsed.data
  const games = new Map(catalog.map((game) => [game.slug, game]))
  let minimumAttempts = 0
  let minimumTime = 0
  for (const [i, s] of design.stages.entries()) {
    const label = `Stage ${i + 1}: `
    if (s.games.some((slug) => !games.has(slug)))
      throw new Error(label + 'a selected game is unavailable in this catalog.')
    if (new Set(s.games).size !== s.games.length)
      throw new Error(label + 'each game can appear once in the stage.')
    if (resultRules.has(s.rule) && s.games.some((slug) => !canScore(slug)))
      throw new Error(label + 'choose games that record a finished result.')
    if (
      ['score', 'combo', 'bank', 'best'].includes(s.rule) &&
      s.games.length !== 1
    )
      throw new Error(label + 'select one game so score units are comparable.')
    if (
      s.rule === 'categories' &&
      new Set(s.games.map((slug) => games.get(slug)!.category)).size < s.count
    )
      throw new Error(label + 'select enough different genres for the goal.')
    if (s.rule === 'discover' && s.games.length < s.count)
      throw new Error(label + 'select enough distinct games for the goal.')
    if (s.rule === 'bank' && (!s.target || LOWER_IS_BETTER.has(s.games[0])))
      throw new Error(
        label +
          'score banks need a positive target in a higher-is-better game.',
      )
    if (
      s.rule === 'daily' &&
      s.games.some((slug) => !CAFE_GAMES.some((game) => game === slug))
    )
      throw new Error(label + 'select only Daily Brew games.')
    if (s.rule === 'best' && s.count !== 1)
      throw new Error(label + 'a personal best counts once.')
    if (s.rule === 'bank' && s.count !== 1)
      throw new Error(label + 'use the total score for a score bank.')
    if (s.rule === 'days') minimumTime += Math.max(0, s.count - 2) * 1440
    minimumAttempts += s.count
  }
  if (design.attempts && design.attempts < minimumAttempts)
    throw new Error(
      `Allow at least ${minimumAttempts} attempts for these stages.`,
    )
  if (design.minutes && design.minutes <= minimumTime)
    throw new Error('The time limit is too short for the day streak.')
  return design
}

export function sharePlan(design: Plan) {
  const bytes = new TextEncoder().encode(JSON.stringify(design))
  return btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}
export function importPlan(text: string, catalog: ChallengeGame[]) {
  const code = text.trim().split('#route=').at(-1)!
  if (!/^[A-Za-z0-9_-]{1,48000}$/.test(code))
    throw new Error('Paste a complete Challenge Studio link or route code.')
  let raw: unknown
  try {
    const bytes = Uint8Array.from(
      atob(code.replaceAll('-', '+').replaceAll('_', '/')),
      (c) => c.charCodeAt(0),
    )
    raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new Error(
      'This route code is damaged. Copy the complete link and try again.',
    )
  }
  return validatePlan(raw, catalog)
}

export function createRun(
  design: Plan,
  catalog: ChallengeGame[],
  activities: Activity[],
  first = 0,
  ghost?: number[],
  now = Date.now(),
): Run {
  validatePlan(design, catalog)
  if (!Number.isInteger(first) || first < 0 || first >= design.stages.length)
    throw new Error('Choose an existing checkpoint.')
  const previous = activities.filter((e) => Date.parse(e.at) <= now)
  const starts = new Map(
    previous.filter((e) => e.kind === 'start').map((e) => [e.run, e.slug]),
  )
  const bests: Record<string, GameResult> = {}
  for (const e of previous) {
    if (
      e.kind === 'result' &&
      e.result &&
      starts.get(e.run) === e.slug &&
      isBetter(e.slug, e.result, bests[e.slug])
    )
      bests[e.slug] = e.result
  }
  const visited = [...new Set(starts.values())]
  for (const s of design.stages.slice(first)) {
    if (
      s.rule === 'discover' &&
      s.games.filter((slug) => !visited.includes(slug)).length < s.count
    )
      throw new Error(
        'Too few unplayed games remain for this discovery goal. Change its games or count.',
      )
  }
  return {
    id: crypto.randomUUID(),
    plan: design,
    first,
    started: now,
    visited,
    bests,
    ghost,
    skip: previous.filter((e) => Date.parse(e.at) === now).map((e) => e.run),
  }
}

const DAY = 86400000
export function judgeRun(
  run: Run,
  activities: Activity[],
  now: number,
  stopped?: number,
) {
  const stages = run.plan.stages
  const deadline = run.plan.minutes
    ? run.started + run.plan.minutes * 60000
    : Infinity
  const cutoff = Math.min(now, deadline, stopped ?? Infinity)
  const events = activities
    .filter((e) => {
      const at = Date.parse(e.at)
      return at >= run.started && at <= cutoff && !run.skip.includes(e.run)
    })
    .sort(
      (a, b) =>
        Date.parse(a.at) - Date.parse(b.at) ||
        (a.kind === b.kind
          ? a.run.localeCompare(b.run)
          : a.kind === 'start'
            ? -1
            : 1),
    )
  let index = run.first,
    value = 0,
    attempts = 0,
    day: number | undefined,
    exhausted = false
  let lastResult: string | undefined
  const splits: number[] = [],
    seen = new Set<string>(),
    results = new Set<string>()
  const visited = new Set(run.visited),
    marks = new Set<string>()
  const eligible = new Map<string, string>()
  for (const e of events) {
    const s = stages[index]
    if (!s) break
    const at = Date.parse(e.at)
    if (e.kind === 'start') {
      if (seen.has(e.run)) continue
      seen.add(e.run)
      const fresh = !visited.has(e.slug)
      visited.add(e.slug)
      if (
        !s.games.includes(e.slug) ||
        (s.rule === 'daily' &&
          (!e.daily || e.daily.practice || e.daily.date !== e.at.slice(0, 10)))
      )
        continue
      if (run.plan.attempts !== null && attempts >= run.plan.attempts) {
        exhausted = true
        break
      }
      attempts++
      eligible.set(e.run, e.slug)
      if (s.rule === 'play') value++
      if (s.rule === 'discover' && fresh) value++
      if (s.rule === 'categories') {
        marks.add(e.category)
        value = marks.size
      }
      if (s.rule === 'days') {
        const utcDay = Math.floor(at / DAY)
        if (utcDay !== day) value = day === utcDay - 1 ? value + 1 : 1
        day = utcDay
      }
    } else {
      if (results.has(e.run) || eligible.get(e.run) !== e.slug || !e.result)
        continue
      results.add(e.run)
      lastResult = e.result.label
      const hit = LOWER_IS_BETTER.has(e.slug)
        ? e.result.score <= s.target
        : e.result.score >= s.target
      if (
        s.rule === 'finish' ||
        s.rule === 'daily' ||
        (s.rule === 'score' && hit)
      )
        value++
      if (s.rule === 'combo') value = hit ? value + 1 : 0
      if (s.rule === 'bank') value += e.result.score
      if (s.rule === 'best' && isBetter(e.slug, e.result, run.bests[e.slug]))
        value = 1
    }
    if (value >= (s.rule === 'bank' ? s.target : s.count)) {
      splits.push(at - run.started)
      index++
      value = 0
      lastResult = undefined
      day = undefined
      marks.clear()
      eligible.clear()
    }
    // The last open attempt can still finish a score stage.
    if (
      index < stages.length &&
      attempts === run.plan.attempts &&
      ![...eligible.keys()].some((id) => !results.has(id))
    ) {
      exhausted = true
      break
    }
  }
  if (
    index < stages.length &&
    stages[index].rule === 'days' &&
    day !== undefined &&
    Math.floor(cutoff / DAY) - day > 1
  )
    value = 0
  const status =
    index === stages.length
      ? 'completed'
      : exhausted
        ? 'out of attempts'
        : stopped !== undefined && stopped <= now && stopped <= deadline
          ? 'retired'
          : now >= deadline
            ? 'expired'
            : 'active'
  return {
    index,
    value,
    attempts,
    splits,
    status,
    deadline,
    lastResult,
    visited: [...visited],
    genres: [...marks],
  }
}
export type Verdict = ReturnType<typeof judgeRun>

export function describeStage(s: Stage, catalog: ChallengeGame[]) {
  const name = catalog.find((g) => g.slug === s.games[0])?.title ?? s.games[0]
  switch (s.rule) {
    case 'play':
      return `Start ${s.count} round${s.count === 1 ? '' : 's'}`
    case 'finish':
      return `Finish ${s.count} round${s.count === 1 ? '' : 's'}`
    case 'categories':
      return `Play ${s.count} different genres`
    case 'days':
      return `Play on ${s.count} consecutive UTC days`
    case 'best':
      return `Beat your starting personal best in ${name}`
    case 'bank':
      return `Bank ${s.target.toLocaleString()} total points in ${name}`
    case 'daily':
      return `Finish ${s.count} current Daily Brew round${s.count === 1 ? '' : 's'}`
    case 'discover':
      return `Try ${s.count} previously unplayed game${s.count === 1 ? '' : 's'}`
    case 'combo':
    case 'score':
      return `Score ${s.target} or ${LOWER_IS_BETTER.has(s.games[0]) ? 'less' : 'more'} in ${name} • ${s.count} ${s.rule === 'combo' ? 'consecutive hits' : 'qualifying results'}`
  }
}
