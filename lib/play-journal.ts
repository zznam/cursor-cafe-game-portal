import { isBetter, type GameResult } from './daily'
import type { Activity } from './passport'

export const DAY_MS = 86_400_000
export interface JournalRound {
  run: string
  slug: string
  title: string
  category: string
  start: number
  end?: number
  result?: GameResult
  daily?: Activity['daily']
}
export type JournalMode = 'all' | 'arcade' | 'daily' | 'practice'
export interface JournalFilter {
  days: number
  mode: JournalMode
  query: string
  outcome: 'all' | 'finished' | 'unfinished'
  date: string
}

export const defaultFilter: JournalFilter = {
  days: 30,
  mode: 'all',
  query: '',
  outcome: 'all',
  date: '',
}
export const utcDate = (time: number) =>
  new Date(time).toISOString().slice(0, 10)

export function journalRounds(activities: Activity[]): JournalRound[] {
  const starts = new Map<string, Activity>()
  const results = new Map<string, Activity>()
  for (const event of activities) {
    if (event.kind === 'start') starts.set(event.run, event)
    else if (event.result) results.set(event.run, event)
  }
  return [...starts.values()]
    .map((event) => {
      const start = Date.parse(event.at)
      const result = results.get(event.run)
      const valid =
        result && result.slug === event.slug && Date.parse(result.at) >= start
      return {
        run: event.run,
        slug: event.slug,
        title: event.title,
        category: event.category,
        daily: event.daily,
        start,
        end: valid ? Date.parse(result.at) : undefined,
        result: valid ? result.result : undefined,
      }
    })
    .sort((a, b) => a.start - b.start || a.run.localeCompare(b.run))
}

export function roundMode(round: JournalRound) {
  if (!round.daily) return 'arcade'
  return round.daily.practice ? 'practice' : 'daily'
}

export function filterJournal(
  rounds: JournalRound[],
  filter: JournalFilter,
  now: number,
  notes: ReadonlyMap<string, string>,
) {
  const term = filter.query.trim().toLowerCase()
  const first = filter.days
    ? Date.parse(utcDate(now)) - (filter.days - 1) * DAY_MS
    : 0
  return rounds.filter(
    (round) =>
      round.start >= first &&
      round.start <= now &&
      (!filter.date || utcDate(round.start) === filter.date) &&
      (filter.mode === 'all' || roundMode(round) === filter.mode) &&
      (filter.outcome === 'all' ||
        Boolean(round.result) === (filter.outcome === 'finished')) &&
      (!term ||
        [
          round.title,
          round.category,
          round.result?.label,
          notes.get(round.run),
        ].some((value) => value?.toLowerCase().includes(term))),
  )
}

export function sittings(rounds: JournalRound[], gapMinutes: number) {
  const groups: { start: number; end: number; rounds: JournalRound[] }[] = []
  for (const round of rounds) {
    let group = groups.at(-1)
    if (!group || round.start - group.end > gapMinutes * 60_000) {
      group = { start: round.start, end: round.start, rounds: [] }
      groups.push(group)
    }
    group.rounds.push(round)
    group.end = Math.max(group.end, round.end ?? round.start)
  }
  return groups.reverse()
}

export function periodComparison(
  rounds: JournalRound[],
  endDate: string,
  days: number,
) {
  const end = Date.parse(endDate + 'T00:00:00Z') + DAY_MS
  function summarize(stop: number) {
    const start = stop - days * DAY_MS
    const rows = rounds.filter(
      (round) => round.start >= start && round.start < stop,
    )
    const finished = rows.filter((round) => round.result).length
    return {
      first: utcDate(start),
      last: utcDate(stop - 1),
      rounds: rows.length,
      finished,
      games: new Set(rows.map((round) => round.slug)).size,
      days: new Set(rows.map((round) => utcDate(round.start))).size,
      completion: rows.length ? Math.round((100 * finished) / rows.length) : 0,
    }
  }
  return { current: summarize(end), previous: summarize(end - days * DAY_MS) }
}

export function calendarMonth(rounds: JournalRound[], month: string) {
  const first = new Date(month + '-01T00:00:00Z')
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate()
  const totals = new Map<string, { plays: number; finished: number }>()
  for (const round of rounds) {
    const date = utcDate(round.start)
    const day = totals.get(date) ?? { plays: 0, finished: 0 }
    day.plays++
    if (round.result) day.finished++
    totals.set(date, day)
  }
  return Array.from({ length: count }, (_, i) => {
    const date = utcDate(first.getTime() + i * DAY_MS)
    return { date, ...(totals.get(date) ?? { plays: 0, finished: 0 }) }
  })
}

export function scoreTimeline(rounds: JournalRound[], slug: string) {
  let best: GameResult | undefined
  // Concurrent sessions may finish in a different order from their starts.
  return rounds
    .filter(
      (round) => round.slug === slug && round.result && round.end !== undefined,
    )
    .sort((a, b) => a.end! - b.end! || a.run.localeCompare(b.run))
    .map((round) => {
      const result = round.result!
      const record = isBetter(slug, result, best)
      if (record) best = result
      return { round, result, record, best: best! }
    })
}

export function dailyDebrief(rounds: JournalRound[]) {
  const groups = new Map<
    string,
    {
      date: string
      title: string
      slug: string
      ranked?: GameResult
      practice?: GameResult
      tries: number
    }
  >()
  for (const round of rounds) {
    if (!round.daily) continue
    const key = round.daily.date + '/' + round.slug
    const group = groups.get(key) ?? {
      date: round.daily.date,
      title: round.title,
      slug: round.slug,
      tries: 0,
    }
    const kind = round.daily.practice ? 'practice' : 'ranked'
    group.tries++
    if (round.result && isBetter(round.slug, round.result, group[kind]))
      group[kind] = round.result
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date))
}

export function compareRounds(a: JournalRound, b: JournalRound) {
  if (a.run === b.run || a.slug !== b.slug || !a.result || !b.result)
    return undefined
  const winner = isBetter(a.slug, a.result, b.result)
    ? 'first'
    : isBetter(b.slug, b.result, a.result)
      ? 'second'
      : 'tie'
  return {
    winner,
    difference: Math.abs(a.result.score - b.result.score),
    elapsedDelta:
      a.end !== undefined && b.end !== undefined
        ? b.end - b.start - (a.end - a.start)
        : undefined,
  }
}

export function journalCsv(
  rounds: JournalRound[],
  notes: ReadonlyMap<string, string>,
) {
  const quote = (value: unknown) => {
    const text = String(value ?? '')
    return (
      '"' +
      (/^\s*[=+@-]/.test(text) ? "'" : '') +
      text.replaceAll('"', '""') +
      '"'
    )
  }
  const rows = rounds.map((r) => [
    new Date(r.start).toISOString(),
    r.title,
    r.category,
    roundMode(r),
    r.daily?.date,
    r.result ? 'Finished' : 'Unfinished',
    r.result?.score,
    r.result?.label,
    notes.get(r.run),
  ])
  return [
    [
      'Started (UTC)',
      'Game',
      'Category',
      'Mode',
      'Daily date',
      'Outcome',
      'Score',
      'Result',
      'Note',
    ],
    ...rows,
  ]
    .map((row) => row.map(quote).join(','))
    .join('\r\n')
}
