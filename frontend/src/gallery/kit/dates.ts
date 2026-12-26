// Notes by date: every page in year, month and week folders, worked out from its path. Files never move, so links and
// the app's own week pages keep working. Year pages are year/2026.md, month pages month/2026-12.md, week pages
// week/2026-w51.md; any page whose name starts with a date sits in that day's week, whichever workspace it is in, and
// so do Academic's weekly agendas. The four designs draw the same rows. Pure (dates.test.ts).

import { AGENDA_DIR, parseAgenda, weekStart } from '../../notes/agenda'
import { weekPage } from './agenda'

export type TreePage = { id: string; title: string; path: string; folder: string }
export type TreeView = 'dates' | 'workspaces'
/** What + makes in a folder. `ask`: it wants a title first; the year, month and week pages have a name of their own. */
export type Add = { say: string; ask: boolean; make: (title: string, dated?: boolean) => { title: string; path: string } }
export type NoteRow<P extends TreePage = TreePage> = {
  key: string
  depth: number
  kind: 'year' | 'month' | 'week' | 'ws' | 'sub' | 'loose' | 'page'
  label: string
  /** Beside the label: a day, a week number, "now". */
  meta: string
  count: number
  open: boolean
  /** The folder that holds today. */
  now: boolean
  /** The workspace the page or folder belongs to. */
  ws?: string
  page?: P
  add?: Add
}
type Ws = { id: string; name: string }

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const at = (iso: string) => new Date(`${iso}T12:00:00`)
const plus = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, 12)
const two = (n: number) => String(n).padStart(2, '0')
export const isoOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
const mondayOf = (d: Date) => plus(d, -((d.getDay() + 6) % 7))
const base = (path: string) => path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, '')
export const pageSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** A week goes to the month and year its Thursday is in, as ISO weeks do. */
export function weekFolder(day: Date): { monday: Date; year: number; month: number; n: number; key: string } {
  const monday = mondayOf(day)
  const thu = plus(monday, 3)
  const year = thu.getFullYear()
  const n = Math.floor(Math.round((thu.getTime() - new Date(year, 0, 1, 12).getTime()) / 864e5) / 7) + 1
  return { monday, year, month: thu.getMonth(), n, key: `${year}/${two(thu.getMonth() + 1)}/w${two(n)}` }
}

type Spot = { is: 'year'; year: number } | { is: 'month'; year: number; month: number } | { is: 'week' | 'day'; day: Date }

/** Where a page belongs in time, from its path; null when nothing in it is a date. */
export function spotOf(path: string): Spot | null {
  const y = /^year\/(\d{4})\.md$/.exec(path)
  if (y) return { is: 'year', year: Number(y[1]) }
  const m = /^month\/(\d{4})-(\d{2})\.md$/.exec(path)
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { is: 'month', year: Number(m[1]), month: Number(m[2]) - 1 }
  const w = /^week\/(\d{4})-w(\d{2})\.md$/.exec(path)
  if (w) return { is: 'week', day: plus(mondayOf(new Date(Number(w[1]), 0, 4, 12)), 7 * (Number(w[2]) - 1)) }
  const name = base(path)
  const agenda = path.startsWith(`${AGENDA_DIR}/`) ? parseAgenda(name) : null
  if (agenda) return { is: 'day', day: weekStart(agenda.year, agenda.n) }
  const d = /^(\d{4}-\d{2}-\d{2})(?![0-9])/.exec(name)
  return d && isoOf(at(d[1])) === d[1] ? { is: 'day', day: at(d[1]) } : null
}

/** "Dec 14 – 20", or "Nov 30 – Dec 6" across two months. */
export function weekLabel(monday: Date): string {
  const end = plus(monday, 6)
  const name = (d: Date) => MONTH[d.getMonth()].slice(0, 3)
  return `${name(monday)} ${monday.getDate()} – ${end.getMonth() === monday.getMonth() ? '' : `${name(end)} `}${end.getDate()}`
}

/** A page's place in words: 2026 / December / Dec 14 – 20. Empty for a page with no date. */
export function crumbs(path: string): string[] {
  const s = spotOf(path)
  if (!s) return []
  if (s.is === 'year') return [String(s.year)]
  if (s.is === 'month') return [String(s.year), MONTH[s.month]]
  const w = weekFolder(s.day)
  return [String(w.year), MONTH[w.month], weekLabel(w.monday)]
}

const wsOf = (path: string) => /^workspaces\/([^/]+?)(?:\/|\.md$)/.exec(path)?.[1].toLowerCase()
const PLAN = { year: 'Year page', month: 'Month page', week: 'Week page' }

/** The rows on screen. `shut` holds only the folders a click has set; the rest open around today and the open page. */
export function noteRows<P extends TreePage>(pages: P[], o: { view: TreeView; iso: string; shut?: Record<string, boolean>; current?: string; workspaces: Ws[] }): NoteRow<P>[] {
  return o.view === 'dates' ? byDate(pages, o) : byWorkspace(pages, o)
}

type Opts = { iso: string; shut?: Record<string, boolean>; current?: string; workspaces: Ws[] }

function byDate<P extends TreePage>(pages: P[], { iso, shut = {}, current }: Opts): NoteRow<P>[] {
  const today = weekFolder(at(iso))
  const mine = pages.find((p) => p.id === current)
  const spot = mine && spotOf(mine.path)
  const here = spot && spot.is !== 'year' && spot.is !== 'month' ? weekFolder(spot.day) : null
  type Week = { w: ReturnType<typeof weekFolder>; plan?: P; days: { p: P; day: Date }[] }
  type Month = { plan?: P; weeks: Map<number, Week> }
  type Year = { plan?: P; months: Map<number, Month> }
  const years = new Map<number, Year>()
  const loose: P[] = []
  const yearAt = (y: number) => years.get(y) ?? (years.set(y, { months: new Map() }), years.get(y)!)
  const monthAt = (y: number, m: number) => {
    const { months } = yearAt(y)
    return months.get(m) ?? (months.set(m, { weeks: new Map() }), months.get(m)!)
  }
  const weekAt = (day: Date) => {
    const w = weekFolder(day)
    const { weeks } = monthAt(w.year, w.month)
    return weeks.get(w.n) ?? (weeks.set(w.n, { w, days: [] }), weeks.get(w.n)!)
  }
  weekAt(at(iso))
  for (const p of pages) {
    const s = spotOf(p.path)
    if (!s) loose.push(p)
    else if (s.is === 'year') yearAt(s.year).plan = p
    else if (s.is === 'month') monthAt(s.year, s.month).plan = p
    else if (s.is === 'week') weekAt(s.day).plan = p
    else weekAt(s.day).days.push({ p, day: s.day })
  }
  const out: NoteRow<P>[] = []
  const isOpen = (key: string, open: boolean) => (key in shut ? !shut[key] : open)
  const page = (p: P, depth: number, label: string, meta = '') =>
    out.push({ key: p.id, depth, kind: 'page', label, meta, count: 0, open: false, now: false, ws: wsOf(p.path), page: p })
  const down = <T,>(m: Map<number, T>) => [...m].sort((a, b) => b[0] - a[0])
  const weekCount = (w: Week) => w.days.length + (w.plan ? 1 : 0)
  const monthCount = (m: Month) => [...m.weeks.values()].reduce((n, w) => n + weekCount(w), m.plan ? 1 : 0)

  for (const [y, year] of down(years)) {
    const yk = String(y)
    const nowY = y === today.year
    const open = isOpen(yk, nowY || y === here?.year || (spot?.is !== undefined && 'year' in spot && spot.year === y))
    out.push({
      key: yk, depth: 0, kind: 'year', label: yk, meta: '', open, now: nowY,
      count: [...year.months.values()].reduce((n, m) => n + monthCount(m), year.plan ? 1 : 0),
      add: year.plan ? undefined : { say: PLAN.year, ask: false, make: () => ({ title: yk, path: `year/${yk}.md` }) },
    })
    if (!open) continue
    if (year.plan) page(year.plan, 1, PLAN.year)
    for (const [m, month] of down(year.months)) {
      const mk = `${yk}/${two(m + 1)}`
      const nowM = nowY && m === today.month
      const openM = isOpen(mk, nowM || (y === here?.year && m === here.month) || (spot?.is === 'month' && spot.year === y && spot.month === m))
      out.push({
        key: mk, depth: 1, kind: 'month', label: MONTH[m], meta: '', open: openM, now: nowM, count: monthCount(month),
        add: month.plan ? undefined : { say: PLAN.month, ask: false, make: () => ({ title: `${MONTH[m]} ${y}`, path: `month/${y}-${two(m + 1)}.md` }) },
      })
      if (!openM) continue
      if (month.plan) page(month.plan, 2, PLAN.month)
      for (const [, week] of down(month.weeks)) {
        const { w } = week
        const nowW = w.key === today.key
        const openW = isOpen(w.key, nowW || w.key === here?.key)
        const day = nowW ? iso : isoOf(w.monday)
        out.push({
          key: w.key, depth: 2, kind: 'week', label: weekLabel(w.monday), meta: nowW ? 'this week' : `W${w.n}`, open: openW, now: nowW, count: weekCount(week),
          add: { say: 'New page', ask: true, make: (t) => ({ title: `${day} ${t}`, path: `week/${day} ${pageSlug(t)}.md` }) },
        })
        if (!openW) continue
        if (week.plan) page(week.plan, 3, PLAN.week)
        for (const { p, day: d } of [...week.days].sort((a, b) => b.day.getTime() - a.day.getTime() || a.p.title.localeCompare(b.p.title))) {
          const agenda = p.path.startsWith(`${AGENDA_DIR}/`)
          page(p, 3, p.title.replace(/^\d{4}-\d{2}-\d{2}[ _-]*/, '') || p.title, agenda ? 'week' : `${DAY[d.getDay()]} ${d.getDate()}`)
        }
      }
    }
  }
  if (loose.length) {
    const open = isOpen('loose', loose.some((p) => p.id === current))
    out.push({ key: 'loose', depth: 0, kind: 'loose', label: 'No date', meta: '', count: loose.length, open, now: false })
    if (open) for (const p of loose) page(p, 1, p.title)
  }
  return out
}

function byWorkspace<P extends TreePage>(pages: P[], { iso, shut = {}, workspaces }: Opts): NoteRow<P>[] {
  const out: NoteRow<P>[] = []
  const page = (p: P, depth: number) => out.push({ key: p.id, depth, kind: 'page', label: p.title, meta: '', count: 0, open: false, now: false, ws: wsOf(p.path), page: p })
  const names = new Set(workspaces.map((w) => w.name))
  for (const w of workspaces) {
    const inside = pages.filter((p) => p.folder === w.name)
    const weeks = inside.filter((p) => p.path.startsWith(`${AGENDA_DIR}/`))
    const open = !shut[w.id]
    out.push({
      key: w.id, depth: 0, kind: 'ws', label: w.name, meta: '', count: inside.length, open, now: false, ws: w.id,
      add: { say: 'New page', ask: true, make: (t, dated = true) => ({ title: `${dated ? `${iso} ` : ''}${t}`, path: `workspaces/${w.id}/${dated ? `${iso} ` : ''}${pageSlug(t)}.md` }) },
    })
    if (!open) continue
    inside.filter((p) => !weeks.includes(p)).forEach((p) => page(p, 1))
    if (w.id !== 'academic') continue
    out.push({
      key: `${w.id}/weeks`, depth: 1, kind: 'sub', label: 'Weekly agendas', meta: '', count: weeks.length, open: !shut[`${w.id}/weeks`], now: false, ws: w.id,
      add: { say: 'New week', ask: true, make: (t) => weekPage(pages, iso, t) },
    })
    if (!shut[`${w.id}/weeks`]) weeks.forEach((p) => page(p, 2))
  }
  // Pages in no workspace and with no place in time: only here would they be missed.
  const rest = pages.filter((p) => !names.has(p.folder) && !spotOf(p.path))
  if (rest.length) {
    out.push({ key: 'rest', depth: 0, kind: 'loose', label: 'No workspace', meta: '', count: rest.length, open: !shut.rest, now: false })
    if (!shut.rest) rest.forEach((p) => page(p, 1))
  }
  return out
}

/** The + over the tree: a page in this week, or by workspace one that belongs to none. */
export const topAdd = (view: TreeView, iso: string): Add => ({
  say: 'New page', ask: true, make: (t) => (view === 'dates' ? { title: `${iso} ${t}`, path: `week/${iso} ${pageSlug(t)}.md` } : { title: t, path: `${pageSlug(t)}.md` }),
})

/** Whether a page is dated in the week that holds `iso`. */
export const inWeekOf = (path: string, iso: string): boolean => {
  const s = spotOf(path)
  return !!s && 'day' in s && weekFolder(s.day).key === weekFolder(at(iso)).key
}
