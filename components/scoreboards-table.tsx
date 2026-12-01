import Link from 'next/link'
import type { ReactNode } from 'react'
import { roomLink, type RoomFilters } from '@/lib/scoreboards'
import type { RoomData } from '@/lib/scoreboards-queries'
import s from './scoreboards.module.css'

export const number = (n: number) => n.toLocaleString('en-US')
export function timestamp(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hourCycle: 'h23',
  }).format(new Date(value))
}
function Grid({
  label,
  headers,
  rows,
}: {
  label: string
  headers: string[]
  rows: { key: string; cells: ReactNode[] }[]
}) {
  return (
    <div className={s.scroller} role="region" aria-label={label} tabIndex={0}>
      <table>
        <caption className={s.sr}>{label}</caption>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((value, i) =>
                i === 0 ? (
                  <th key={headers[i]} scope="row">
                    {value}
                  </th>
                ) : (
                  <td key={headers[i]}>{value}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function RecordsTable({
  data,
  f,
  label,
}: {
  data: RoomData
  f: RoomFilters
  label: string
}) {
  const profile = (name: string) => (
    <Link
      prefetch={false}
      href={roomLink(f, { view: 'profile', name, section: 'ladder' })}
    >
      {name}
    </Link>
  )
  const game = (r: { title: string; slug: string; category: string }) => (
    <>
      <Link
        prefetch={false}
        href={roomLink(f, {
          view: 'cabinet',
          game: r.slug,
          section: 'ladder',
          score: '',
        })}
      >
        {r.title}
      </Link>
      <small>{r.category}</small>
    </>
  )
  const grid = (
    headers: string[],
    rows: { key: string; cells: ReactNode[] }[],
  ) => <Grid {...{ label, headers, rows }} />
  switch (data.kind) {
    case 'hall':
      return grid(
        ['Cabinet', 'Record holder', 'High score', 'Names', 'Submissions'],
        data.result.rows.map((r) => ({
          key: r.slug,
          cells: [
            game(r),
            r.leader ? (
              <>
                {profile(r.leader)}
                {r.leaders > 1 && <small>+{r.leaders - 1} tied</small>}
              </>
            ) : (
              'Open record'
            ),
            r.best === null ? '—' : number(r.best),
            number(r.names),
            number(r.attempts),
          ],
        })),
      )
    case 'ladder':
      return grid(
        [
          'Rank',
          'Public name',
          'Best',
          'Attempts',
          'To tie next rank',
          ...(f.window === 'week' ? ['Since last week'] : []),
        ],
        data.result.rows.map((r) => ({
          key: r.name,
          cells: [
            '#' + r.place,
            <>
              {profile(r.name)}
              {r.ties > 1 && <small>{r.ties} tied</small>}
            </>,
            number(r.best),
            number(r.attempts),
            r.higher === null ? 'Leading' : number(r.higher - r.best),
            ...(f.window === 'week'
              ? [
                  r.previous === null
                    ? 'New this week'
                    : r.previous === r.place
                      ? 'Held position'
                      : (r.previous > r.place ? 'Up ' : 'Down ') +
                        Math.abs(r.previous - r.place),
                ]
              : []),
          ],
        })),
      )
    case 'names':
      return grid(
        ['Public name', 'Cabinets', 'Submissions', 'Last seen (UTC)'],
        data.result.rows.map((r) => ({
          key: r.name,
          cells: [
            profile(r.name),
            r.cabinets,
            number(r.attempts),
            timestamp(r.last),
          ],
        })),
      )
    case 'profile':
      return grid(
        ['Cabinet', 'Rank', 'Name best', 'Field', 'Submissions'],
        data.result.rows.map((r) => ({
          key: r.slug,
          cells: [
            game(r),
            '#' + r.place,
            number(r.best),
            number(r.field),
            number(r.attempts),
          ],
        })),
      )
    case 'records':
    case 'attempts':
    case 'improvements': {
      const history = data.kind !== 'attempts'
      return grid(
        [
          'When (UTC)',
          ...(data.kind === 'improvements' ? ['Cabinet'] : ['Public name']),
          'Score',
          ...(history ? ['Gain'] : []),
        ],
        data.result.rows.map((r, i) => ({
          key: r.at + '-' + i,
          cells: [
            timestamp(r.at),
            data.kind === 'improvements' ? game(r) : profile(r.name),
            number(r.score),
            ...(history
              ? [
                  r.old === null
                    ? 'Opening score'
                    : '+' + number(r.score - r.old),
                ]
              : []),
          ],
        })),
      )
    }
    case 'rivals':
      return grid(
        ['Cabinet', f.name + ' best', f.rival + ' best', 'Winner & margin'],
        data.result.rows.map((r) => ({
          key: r.slug,
          cells: [
            game(r),
            <>
              {number(r.first_score)}
              <small>Rank #{r.first_place}</small>
            </>,
            <>
              {number(r.second_score)}
              <small>Rank #{r.second_place}</small>
            </>,
            r.first_score === r.second_score
              ? 'Tie'
              : (r.first_score > r.second_score ? f.name : f.rival) +
                ' by ' +
                number(Math.abs(r.first_score - r.second_score)),
          ],
        })),
      )
    case 'medals':
      return grid(
        ['Standing', 'Public name', 'Gold', 'Silver', 'Bronze'],
        data.result.rows.map((r) => ({
          key: r.name,
          cells: ['#' + r.place, profile(r.name), r.gold, r.silver, r.bronze],
        })),
      )
    case 'races':
      return grid(
        ['Cabinet', 'Leader', 'Top score', 'Chasing score', 'Margin'],
        data.result.rows.map((r) => ({
          key: r.slug,
          cells: [
            game(r),
            profile(r.leader),
            number(r.best),
            number(r.second),
            r.leaders > 1
              ? 'Tied lead'
              : (100 * r.relative).toLocaleString('en-US', {
                  maximumFractionDigits: 2,
                }) + '%',
          ],
        })),
      )
  }
}
