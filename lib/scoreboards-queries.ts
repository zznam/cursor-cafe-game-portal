import { UNRANKED_GAMES } from './game-score'
import { recordsPageSize, shiftWeek, type RoomFilters } from './scoreboards'

export interface ScoreRead {
  <T extends Record<string, unknown>>(
    text: string,
    values: unknown[],
  ): Promise<T[]>
}
interface Cabinet {
  slug: string
  title: string
  category: string
}
interface Ranked extends Cabinet {
  name: string
  best: number
  attempts: number
  place: number
  field: number
  ties: number
}
export interface HallRow extends Cabinet {
  leader: string | null
  best: number | null
  names: number
  attempts: number
  leaders: number
}
export interface LadderRow extends Ranked {
  higher: number | null
  previous: number | null
}
export interface EventRow extends Cabinet {
  name: string
  score: number
  at: string
  old: number | null
}
export interface NameRow {
  name: string
  cabinets: number
  attempts: number
  last: string
}
export interface MedalRow {
  name: string
  gold: number
  silver: number
  bronze: number
  place: number
}
export interface RaceRow extends HallRow {
  best: number
  leader: string
  second: number
  relative: number
}
export interface RivalRow extends Cabinet {
  first_score: number
  second_score: number
  first_place: number
  second_place: number
}
export interface RoomSummary extends Cabinet {
  field: number
  attempts: number
  low: number | null
  quartile: number | null
  median: number | null
  upper: number | null
  high: number | null
  higher: number
  equal: number
  lower: number
  next_score: number | null
}
export interface RivalSummary {
  wins: number
  draws: number
  losses: number
}
interface Rows {
  hall: HallRow
  ladder: LadderRow
  attempts: EventRow
  records: EventRow
  names: NameRow
  profile: Ranked
  improvements: EventRow
  rivals: RivalRow
  medals: MedalRow
  races: RaceRow
}
export type Dataset = keyof Rows
export interface Result<K extends Dataset> {
  rows: Rows[K][]
  total: number
  summary: RoomSummary | null
  matchup: RivalSummary | null
  categories: string[]
}

// Anonymous browser identifiers and arbitrary submission metadata never enter the public projections.
const common = `
WITH p AS NOT MATERIALIZED (SELECT $1::text AS category, $2::text AS game, $3::timestamptz AS since,
  $4::timestamptz AS until, $5::text AS handle, $6::text AS rival, $7::text AS needle, $8::bigint AS target),
catalog AS (
  SELECT g.id,g.slug,g.title,g.category FROM public.games g CROSS JOIN p
  WHERE g.slug<>ALL($11::text[]) AND (p.category='' OR g.category=p.category) AND (p.game='' OR g.slug=p.game)
), entries AS (
  SELECT c.slug, btrim(l.username) AS name, l.score, l.created_at AS at, l.id AS event
  FROM public.leaderboards l JOIN catalog c ON c.id=l.game_id CROSS JOIN p
  WHERE (p.since IS NULL OR l.created_at>=p.since) AND l.created_at<p.until
), bests AS (
  SELECT slug,name,max(score) AS best,count(*) AS attempts,max(at) AS last
  FROM entries GROUP BY slug,name
), ranked AS (
  SELECT b.*,rank() OVER (PARTITION BY slug ORDER BY best DESC) AS place,
    count(*) OVER (PARTITION BY slug) AS field, count(*) OVER (PARTITION BY slug,best) AS ties
  FROM bests b
), levels AS (
  SELECT slug,best,lag(best) OVER (PARTITION BY slug ORDER BY best DESC) AS higher
  FROM (SELECT DISTINCT slug,best FROM bests) d
), prior_bests AS (
  SELECT c.slug,btrim(l.username) AS name,max(l.score) AS best FROM catalog c
  JOIN public.leaderboards l ON l.game_id=c.id CROSS JOIN p
  WHERE l.created_at>=p.since-interval '168 hours' AND l.created_at<p.since GROUP BY c.slug,btrim(l.username)
), prior AS (
  SELECT slug,name,rank() OVER (PARTITION BY slug ORDER BY best DESC) AS place FROM prior_bests
), leaders AS (
  SELECT c.slug,c.title,c.category,max(r.best) AS best,min(r.name) FILTER (WHERE r.place=1) AS leader,
    count(r.name) AS names,count(r.name) FILTER (WHERE r.place=1) AS leaders,coalesce(sum(r.attempts),0) AS attempts
  FROM catalog c LEFT JOIN ranked r USING(slug) GROUP BY c.slug,c.title,c.category
), paired AS (
  SELECT c.slug,c.title,c.category,a.best AS first_score,b.best AS second_score,a.place AS first_place,b.place AS second_place
  FROM ranked a JOIN ranked b USING(slug) JOIN catalog c USING(slug) CROSS JOIN p
  WHERE a.name=p.handle AND b.name=p.rival AND p.handle<>p.rival
)`

const statements: Record<Dataset, { select: string; order: string }> = {
  hall: {
    select: 'SELECT * FROM leaders',
    order: 'names DESC, attempts DESC, title, slug',
  },
  ladder: {
    select: `SELECT c.title,c.category,r.*,l.higher,h.place AS previous FROM ranked r JOIN catalog c USING(slug)
    JOIN levels l USING(slug,best) LEFT JOIN prior h USING(slug,name)`,
    order: 'place,name',
  },
  attempts: {
    select:
      'SELECT c.title,c.category,e.*,NULL::bigint AS old FROM entries e JOIN catalog c USING(slug)',
    order: 'at DESC,event DESC',
  },
  records: {
    select: `SELECT c.title,c.category,e.* FROM (SELECT entries.*,max(score) OVER
      (PARTITION BY slug ORDER BY at,event ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS old
      FROM entries) e JOIN catalog c USING(slug) WHERE old IS NULL OR score>old`,
    order: 'at DESC,event DESC',
  },
  names: {
    select: `SELECT name,count(*) AS cabinets,sum(attempts) AS attempts,max(last) AS last FROM bests CROSS JOIN p
    WHERE strpos(lower(name),lower(p.needle))>0 GROUP BY name`,
    order: 'attempts DESC,name',
  },
  profile: {
    select:
      'SELECT c.title,c.category,r.* FROM ranked r JOIN catalog c USING(slug) CROSS JOIN p WHERE r.name=p.handle',
    order: 'place, title, slug',
  },
  improvements: {
    select: `SELECT c.title,c.category,e.* FROM (SELECT e.*,max(score) OVER
      (PARTITION BY slug ORDER BY at,event ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS old
      FROM entries e CROSS JOIN p WHERE name=p.handle) e JOIN catalog c USING(slug)
      WHERE old IS NULL OR score>old`,
    order: 'at DESC,event DESC',
  },
  rivals: { select: 'SELECT * FROM paired', order: 'title, slug' },
  medals: {
    select: `SELECT m.*,rank() OVER(ORDER BY gold DESC,silver DESC,bronze DESC) AS place FROM
    (SELECT name,count(*) FILTER(WHERE place=1) AS gold,count(*) FILTER(WHERE place=2) AS silver,
      count(*) FILTER(WHERE place=3) AS bronze FROM ranked WHERE place<=3 GROUP BY name) m`,
    order: 'place,name',
  },
  races: {
    select: `SELECT l.*,x.second,CASE WHEN l.best=0 THEN 0 ELSE (l.best-x.second)::numeric/l.best END AS relative
      FROM leaders l JOIN (SELECT slug,max(best) FILTER(WHERE n=2) AS second FROM
      (SELECT slug,best,row_number() OVER(PARTITION BY slug ORDER BY best DESC,name) AS n FROM bests) t
      GROUP BY slug) x USING(slug) WHERE l.names>=2`,
    order: 'relative,names DESC,title,slug',
  },
}
const cabinetSummary = `(SELECT to_jsonb(s) FROM (
  SELECT c.slug,c.title,c.category,count(b.name) AS field,coalesce(sum(b.attempts),0) AS attempts,
    min(best) AS low,percentile_disc(.25) WITHIN GROUP(ORDER BY best) AS quartile,
    percentile_disc(.50) WITHIN GROUP(ORDER BY best) AS median,percentile_disc(.75) WITHIN GROUP(ORDER BY best) AS upper,
    max(best) AS high,count(*) FILTER(WHERE best>p.target) AS higher,count(*) FILTER(WHERE best=p.target) AS equal,
    count(*) FILTER(WHERE best<p.target) AS lower,min(best) FILTER(WHERE best>p.target) AS next_score
  FROM catalog c CROSS JOIN p LEFT JOIN bests b ON c.slug=b.slug GROUP BY c.slug,c.title,c.category
) s)`
const matchupSummary = `(SELECT jsonb_build_object('wins',count(*) FILTER(WHERE first_score>second_score),
  'draws',count(*) FILTER(WHERE first_score=second_score),'losses',count(*) FILTER(WHERE first_score<second_score)) FROM paired)`

export function dataset(f: RoomFilters): Dataset {
  if (f.view === 'cabinet')
    return f.section === 'history'
      ? 'records'
      : f.section === 'attempts'
        ? 'attempts'
        : 'ladder'
  if (f.view === 'profile' && f.section === 'history') return 'improvements'
  return f.view
}
export async function readRecords<K extends Dataset>(
  read: ScoreRead,
  kind: K,
  f: RoomFilters,
  now: Date,
): Promise<Result<K>> {
  const { select, order } = statements[kind]
  const game = f.view === 'cabinet' ? f.game || '-' : ''
  const since = f.window === 'week' ? f.week + 'T00:00:00Z' : null
  const until =
    f.window === 'week'
      ? shiftWeek(f.week, 1) + 'T00:00:00Z'
      : now.toISOString()
  const [result] = await read<Result<K> & Record<string, unknown>>(
    `${common},
    matches AS (${select}), sliced AS (SELECT * FROM matches ORDER BY ${order} LIMIT $9 OFFSET $10)
    SELECT coalesce((SELECT jsonb_agg(to_jsonb(s)-'event' ORDER BY ${order}) FROM sliced s),'[]') AS rows,
    (SELECT count(*)::double precision FROM matches) AS total,
    ${f.view === 'cabinet' ? cabinetSummary : 'NULL::jsonb'} AS summary,
    ${kind === 'rivals' ? matchupSummary : 'NULL::jsonb'} AS matchup,
    ARRAY(SELECT DISTINCT category FROM public.games WHERE slug<>ALL($11::text[]) ORDER BY category) AS categories`,
    [
      f.category,
      game,
      since,
      until,
      f.name,
      f.rival,
      f.q,
      f.score || null,
      recordsPageSize,
      (f.page - 1) * recordsPageSize,
      [...UNRANKED_GAMES],
    ],
  )
  return result
}

export type RoomData = {
  [K in Dataset]: { kind: K; result: Result<K> }
}[Dataset]
