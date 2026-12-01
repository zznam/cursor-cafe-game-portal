import { z } from 'zod'

export const formats = {
  knockout: 'Seeded knockout',
  league: 'Round robin',
  swiss: 'Swiss',
} as const
export const rulesSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    game: z.string().trim().min(1).max(80),
    format: z.enum(['knockout', 'league', 'swiss']),
    scoreOrder: z.enum(['high', 'low']).default('high'),
    names: z.array(z.string().trim().min(1).max(40)).min(2).max(16),
    doubles: z.boolean(),
    playoff: z.boolean(),
    bronze: z.boolean(),
    rounds: z.number().int().min(1).max(5),
    stations: z.number().int().min(1).max(8),
    minutes: z.number().int().min(1).max(240),
    start: z
      .number()
      .int()
      .min(0)
      .max(Date.UTC(2100, 0, 1)),
  })
  .superRefine((rules, ctx) => {
    if (
      new Set(rules.names.map((name) => name.toLowerCase())).size !==
      rules.names.length
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Give every entrant a different name.',
      })
    if (rules.doubles && (rules.names.length < 4 || rules.names.length % 2))
      ctx.addIssue({
        code: 'custom',
        message: 'Doubles needs an even number of players, at least four.',
      })
    const count = rules.names.length / (rules.doubles ? 2 : 1)
    if (
      rules.format === 'swiss' &&
      rules.rounds > count - (count % 2 === 0 ? 1 : 0)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Reduce the Swiss rounds or add more entrants.',
      })
  })
export type Rules = z.infer<typeof rulesSchema>
const seedSchema = z.number().int().min(1).max(16)
const scoreSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('score'),
    a: z.number().int().min(0).max(999999),
    b: z.number().int().min(0).max(999999),
  }),
  z.object({ type: z.literal('forfeit'), side: z.enum(['a', 'b']) }),
])
export type Score = z.infer<typeof scoreSchema>
const resultSchema = z.object({
  a: seedSchema,
  b: seedSchema,
  score: scoreSchema,
})
const recordSchema = z.record(
  z.string().regex(/^(ko|rr|sw|playoff|bronze)-[1-9]\d?-[1-9]\d?$/),
  resultSchema,
)
type Results = z.infer<typeof recordSchema>
const eventSchema = z.object({
  version: z.literal(1),
  id: z.uuid(),
  rules: rulesSchema,
  results: recordSchema,
  previous: recordSchema.nullable(),
  revision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
})
export type Tournament = z.infer<typeof eventSchema>
export type Entrant = { seed: number; members: string[]; name: string }
export type Standing = Entrant & {
  points: number
  wins: number
  draws: number
  losses: number
  scored: number
  conceded: number
  byes: number
}
export type Match = {
  id: string
  round: number
  slot: number
  kind: 'league' | 'swiss' | 'knockout' | 'final' | 'bronze'
  lowerWins?: boolean
  a?: number
  b?: number
  bye?: number
  score?: Score
  station?: number
  at?: number
}

export function newTournament(rules: Rules, id: string): Tournament {
  return eventSchema.parse({
    version: 1,
    id,
    rules,
    results: {},
    previous: null,
    revision: 0,
  })
}
export function entrants(rules: Rules): Entrant[] {
  const count = rules.doubles ? rules.names.length / 2 : rules.names.length
  return rules.names.slice(0, count).map((first, index) => {
    const members = rules.doubles
      ? [first, rules.names[rules.names.length - 1 - index]]
      : [first]
    return { seed: index + 1, members, name: members.join(' + ') }
  })
}

export function winner(match: Match): number | undefined {
  if (match.bye) return match.bye
  const score = match.score
  if (!score) return
  if (score.type === 'forfeit') return score.side === 'a' ? match.b : match.a
  if (score.a !== score.b)
    return (match.lowerWins ? score.a < score.b : score.a > score.b)
      ? match.a
      : match.b
}

function rank(table: Map<number, Standing>, lowerWins: boolean) {
  const direction = lowerWins ? -1 : 1
  return [...table.values()].sort(
    (a, b) =>
      b.points - a.points ||
      direction * (b.scored - b.conceded - (a.scored - a.conceded)) ||
      direction * (b.scored - a.scored) ||
      a.seed - b.seed,
  )
}
function credit(table: Map<number, Standing>, match: Match, knockout: boolean) {
  // League/Swiss championship matches determine placement outside qualifying points.
  if (!knockout && match.kind === 'final') return
  if (match.bye) {
    const row = table.get(match.bye)!
    row.byes += 1
    if (match.kind === 'swiss') row.points += 3
    return
  }
  if (!match.score || !match.a || !match.b) return
  const a = table.get(match.a)!,
    b = table.get(match.b)!
  if (match.score.type === 'score') {
    a.scored += match.score.a
    a.conceded += match.score.b
    b.scored += match.score.b
    b.conceded += match.score.a
  }
  const win = winner(match)
  if (win) {
    const [first, second] = win === a.seed ? [a, b] : [b, a]
    first.points += 3
    first.wins++
    second.losses++
  } else {
    for (const row of [a, b]) {
      row.draws++
      row.points++
    }
  }
}

// Minimum-cost matching: a repeat always costs more than all score-distance penalties combined.
// A ghost seed represents a bye and prefers a lower-ranked entrant who has had fewer byes.
function swissPairs(rows: Standing[], past: Match[]): [number, number][] {
  const seeds = rows.map((row) => row.seed)
  if (seeds.length % 2) seeds.push(0)
  const costs = seeds.map((a, i) =>
    seeds.map((b, j) => {
      if (!b)
        return rows[i] ? rows[i].byes * 1_000_000 + (rows.length - i) * 100 : 0
      if (!a) return 0
      const repeats = past.filter(
        (m) => (m.a === a && m.b === b) || (m.a === b && m.b === a),
      ).length
      return (
        repeats * 10_000 +
        Math.abs(rows[i].points - rows[j].points) * 20 +
        Math.abs(i - j)
      )
    }),
  )
  const memo = new Map<number, { cost: number; mate: number }>()
  function best(mask: number): number {
    if (!mask) return 0
    const cached = memo.get(mask)
    if (cached) return cached.cost
    const i = 31 - Math.clz32(mask & -mask)
    let cost = Infinity,
      mate = -1
    for (let j = i + 1; j < seeds.length; j++) {
      if (!(mask & (1 << j))) continue
      const total = costs[i][j] + best(mask ^ (1 << i) ^ (1 << j))
      if (total < cost) {
        cost = total
        mate = j
      }
    }
    memo.set(mask, { cost, mate })
    return cost
  }
  let mask = (1 << seeds.length) - 1
  best(mask)
  const pairs: [number, number][] = []
  while (mask) {
    const i = 31 - Math.clz32(mask & -mask),
      j = memo.get(mask)!.mate
    pairs.push([seeds[i], seeds[j]])
    mask ^= (1 << i) | (1 << j)
  }
  return pairs
}

export function tournamentBoard(event: Tournament) {
  const { rules, results } = event
  const lowerWins = rules.scoreOrder === 'low'
  const players = entrants(rules)
  const table = new Map(
    players.map((p) => [
      p.seed,
      {
        ...p,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        scored: 0,
        conceded: 0,
        byes: 0,
      },
    ]),
  )
  const matches: Match[] = []
  function add(
    id: string,
    kind: Match['kind'],
    round: number,
    slot: number,
    a?: number,
    b?: number,
  ) {
    const match: Match = { id, kind, round, slot, a, b, lowerWins }
    if (a === 0 || b === 0) match.bye = a || b
    const saved = results[id]
    if (a && b && saved?.a === a && saved.b === b) {
      const score = saved.score
      if (
        score.type === 'forfeit' ||
        score.a !== score.b ||
        kind === 'league' ||
        kind === 'swiss'
      )
        match.score = score
    }
    matches.push(match)
    credit(table, match, rules.format === 'knockout')
    return match
  }

  let lastRound = 0
  if (rules.format === 'knockout') {
    let order = [1, 2]
    while (order.length < players.length) {
      const size = order.length * 2
      order = order.flatMap((seed) => [seed, size + 1 - seed])
    }
    let slots: (number | undefined)[] = order.map((seed) =>
      seed <= players.length ? seed : 0,
    )
    let semifinalists: Match[] = []
    while (slots.length > 1) {
      lastRound++
      const thisRound: Match[] = []
      for (let i = 0; i < slots.length; i += 2) {
        thisRound.push(
          add(
            `ko-${lastRound}-${i / 2 + 1}`,
            slots.length === 2 ? 'final' : 'knockout',
            lastRound,
            i / 2 + 1,
            slots[i],
            slots[i + 1],
          ),
        )
      }
      if (slots.length === 4) semifinalists = thisRound
      slots = thisRound.map(winner)
    }
    if (rules.bronze && players.length >= 4) {
      const losers = semifinalists.map((m) =>
        winner(m) ? (winner(m) === m.a ? m.b : m.a) : undefined,
      )
      add(`bronze-${lastRound}-2`, 'bronze', lastRound, 2, losers[0], losers[1])
    }
  } else if (rules.format === 'league') {
    const wheel = players.map((p) => p.seed)
    if (wheel.length % 2) wheel.push(0)
    lastRound = wheel.length - 1
    for (let round = 1; round <= lastRound; round++) {
      for (let i = 0; i < wheel.length / 2; i++) {
        add(
          `rr-${round}-${i + 1}`,
          'league',
          round,
          i + 1,
          wheel[i],
          wheel[wheel.length - 1 - i],
        )
      }
      wheel.splice(1, 0, wheel.pop()!)
    }
  } else {
    lastRound = rules.rounds
    for (let round = 1; round <= lastRound; round++) {
      const pairs = swissPairs(rank(table, lowerWins), matches)
      pairs.forEach(([a, b], index) =>
        add(`sw-${round}-${index + 1}`, 'swiss', round, index + 1, a, b),
      )
      if (matches.some((m) => !m.bye && !m.score)) break
    }
  }

  let standings = rank(table, lowerWins)
  const qualifiersDone = matches.every((m) => m.score || m.bye)
  if (rules.format !== 'knockout' && rules.playoff) {
    const [a, b] = qualifiersDone ? standings : []
    add(
      `playoff-${lastRound + 1}-1`,
      'final',
      lastRound + 1,
      1,
      a?.seed,
      b?.seed,
    )
  }
  let nextWave = 0
  for (const round of new Set(matches.map((m) => m.round))) {
    const fixtures = matches.filter((m) => m.round === round && !m.bye)
    // Swiss pairings open incrementally, but the final still follows every planned round.
    if (rules.format === 'swiss') {
      const wavesPerRound = Math.ceil(
        Math.floor(players.length / 2) / rules.stations,
      )
      nextWave = (round - 1) * wavesPerRound
    }
    fixtures.forEach((m, index) => {
      m.station = 1 + (index % rules.stations)
      m.at =
        rules.start +
        (nextWave + Math.floor(index / rules.stations)) * rules.minutes * 60_000
    })
    nextWave += Math.ceil(fixtures.length / rules.stations)
  }
  const final = matches.find((m) => m.kind === 'final')
  const champion = final
    ? winner(final)
    : qualifiersDone
      ? standings[0].seed
      : undefined
  const bronze = matches.find((m) => m.kind === 'bronze')
  if (rules.format === 'knockout' || (final && champion)) {
    const medal = (seed: number) => {
      if (champion === seed) return 100
      if (final && (final.a === seed || final.b === seed)) return 90
      if (bronze && winner(bronze) === seed) return 80
      return Math.max(
        0,
        ...matches
          .filter((m) => m.a === seed || m.b === seed)
          .map((m) => m.round),
      )
    }
    standings = standings.sort((a, b) => medal(b.seed) - medal(a.seed))
  }
  return {
    matches,
    standings,
    champion,
    complete: matches.every((m) => m.bye || m.score),
  }
}

function retained(event: Tournament): Results {
  const results: Results = {}
  for (const m of tournamentBoard(event).matches) {
    if (m.a && m.b && m.score)
      results[m.id] = { a: m.a, b: m.b, score: m.score }
  }
  return results
}

export function recordResult(
  event: Tournament,
  id: string,
  score: Score | null,
): Tournament {
  const match = tournamentBoard(event).matches.find((m) => m.id === id)
  if (!match?.a || !match.b || match.bye)
    throw new Error('Both opponents must be known before scoring.')
  const results = { ...event.results }
  if (score) {
    const checked = scoreSchema.safeParse(score)
    if (!checked.success) throw new Error('Use whole scores from 0 to 999999.')
    if (
      score.type === 'score' &&
      score.a === score.b &&
      match.kind !== 'league' &&
      match.kind !== 'swiss'
    )
      throw new Error(
        'This match needs a winner. Play a tiebreak before saving.',
      )
    results[id] = { a: match.a, b: match.b, score }
  } else delete results[id]
  if (JSON.stringify(results[id]) === JSON.stringify(event.results[id]))
    return event
  const next = {
    ...event,
    previous: event.results,
    results,
    revision: event.revision + 1,
  }
  next.results = retained(next)
  return next
}

export function undoResult(event: Tournament): Tournament {
  if (!event.previous) throw new Error('There is no score change to undo.')
  return {
    ...event,
    results: event.previous,
    previous: null,
    revision: event.revision + 1,
  }
}

export function parseTournament(text: string): Tournament {
  if (text.length > 100_000)
    throw new Error('This tournament file is too large.')
  let event: Tournament
  try {
    event = eventSchema.parse(JSON.parse(text))
  } catch {
    throw new Error('Choose a valid version 1 tournament backup.')
  }
  const verify = (results: Results) => {
    if (
      Object.keys(retained({ ...event, results })).length !==
      Object.keys(results).length
    )
      throw new Error('The backup contains a score for an unavailable match.')
  }
  verify(event.results)
  if (event.previous) verify(event.previous)
  return event
}

export function standingsCsv(event: Tournament): string {
  const safe = (text: string) =>
    '"' +
    (/^[=+\-@\t\r\n]/.test(text) ? "'" : '') +
    text.replaceAll('"', '""') +
    '"'
  const rows = tournamentBoard(event).standings.map((r, i) =>
    [
      i + 1,
      safe(r.name),
      r.points,
      r.wins,
      r.draws,
      r.losses,
      r.byes,
      r.scored,
      r.conceded,
    ].join(','),
  )
  return [
    'Rank,Entrant,Points,Wins,Draws,Losses,Byes,Score for,Score against',
    ...rows,
  ].join('\r\n')
}
