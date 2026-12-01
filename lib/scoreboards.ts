export const roomViews = [
  'hall',
  'cabinet',
  'names',
  'profile',
  'rivals',
  'medals',
  'races',
] as const
export type RoomView = (typeof roomViews)[number]
export type RoomParams = Record<string, string | string[] | undefined>
export const recordsPageSize = 20
export const maxRecordsPage = 500
export const weekDays = 7 * 86_400_000

export interface RoomFilters {
  view: RoomView
  category: string
  game: string
  name: string
  rival: string
  q: string
  window: 'all' | 'week'
  week: string
  section: 'ladder' | 'attempts' | 'history'
  score: string
  page: number
}
export function weekOf(date: Date) {
  const day = new Date(date)
  day.setUTCHours(0, 0, 0, 0)
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}
export function shiftWeek(week: string, by: number) {
  return new Date(Date.parse(week + 'T00:00:00Z') + by * weekDays)
    .toISOString()
    .slice(0, 10)
}
export function roomFilters(params: RoomParams, now = new Date()): RoomFilters {
  const value = (key: string, limit: number) => {
    const input = params[key]
    return typeof input === 'string' && input.length <= limit
      ? input.trim()
      : ''
  }
  const rawWeek = value('week', 10)
  const time = new Date(rawWeek + 'T00:00:00Z')
  const current = weekOf(now)
  const validWeek =
    /^\d{4}-\d{2}-\d{2}$/.test(rawWeek) &&
    Number.isFinite(+time) &&
    time.toISOString().slice(0, 10) === rawWeek &&
    rawWeek >= '1970-01-01' &&
    rawWeek <= current
  const score = value('score', 16)
  const page = Number(value('page', 6))
  const section = value('section', 8)
  return {
    view: roomViews.find((item) => item === params.view) ?? 'hall',
    category: value('category', 40),
    game: value('game', 128),
    name: value('name', 30),
    rival: value('rival', 30),
    q: value('q', 30),
    window: params.window === 'week' ? 'week' : 'all',
    week: validWeek ? weekOf(time) : current,
    section:
      section === 'history' || section === 'attempts' ? section : 'ladder',
    score:
      /^\d+$/.test(score) && Number.isSafeInteger(Number(score))
        ? String(Number(score))
        : '',
    page: Number.isInteger(page)
      ? Math.max(1, Math.min(maxRecordsPage, page))
      : 1,
  }
}
export function roomQuery(f: RoomFilters, change: Partial<RoomFilters> = {}) {
  const v = { ...f, page: 1, ...change }
  const p = new URLSearchParams()
  if (v.view !== 'hall') p.set('view', v.view)
  if (v.category) p.set('category', v.category)
  if (v.window === 'week') {
    p.set('window', 'week')
    p.set('week', v.week)
  }
  if (v.view === 'cabinet') {
    if (v.game) p.set('game', v.game)
    if (v.score) p.set('score', v.score)
  }
  if (v.view === 'names' && v.q) p.set('q', v.q)
  if (v.view === 'profile' || v.view === 'rivals') {
    if (v.name) p.set('name', v.name)
    if (v.view === 'rivals' && v.rival) p.set('rival', v.rival)
  }
  if (
    (v.view === 'cabinet' ||
      (v.view === 'profile' && v.section === 'history')) &&
    v.section !== 'ladder'
  )
    p.set('section', v.section)
  if (v.page > 1) p.set('page', String(v.page))
  return p
}
export function roomLink(f: RoomFilters, change: Partial<RoomFilters> = {}) {
  const query = roomQuery(f, change).toString()
  return '/scoreboards' + (query ? '?' + query : '')
}
