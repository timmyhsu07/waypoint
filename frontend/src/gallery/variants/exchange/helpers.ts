// Terminal: pure helpers (tested in code.test.ts).
import type { CSSProperties } from 'react'
import { addDays, DAY } from '../../kit/rules'
import type { NotesTabId } from '../../demo'
import { isLate, lengthMin, type Todo } from '../../kit/todo'

const COLORED = ['research', 'academic', 'internships', 'realtorch', 'prep']

/** The Monday of the week `now` is in, as yyyy-mm-dd; an event's `day` counts from it. */
export function mondayOf(now: { iso: string; day: number }): string {
  const x = addDays(now.iso, -now.day)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

/** A typed address as one a browser takes: https:// is added when it names no scheme. */
export const webUrl = (u: string) => (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(u) ? u : `https://${u}`)
export const hostOf = (u: string) => u.replace(/^https?:\/\//i, '').split('/')[0]

/** The command that opens a page: by its title, or by its number when the title would not find it. */
export function noteCmd(pages: { id: string; title: string }[], id: string): string {
  const i = pages.findIndex((p) => p.id === id)
  const t = pages[i]?.title ?? ''
  const found = pages.findIndex((p) => p.title.toLowerCase() === t.toLowerCase())
  return `note ${found === i && !/^\d+$/.test(t) && !/(^|\s)--\w/.test(t) ? t : i + 1}`
}

/** The five fixed workspaces in one order, whatever order they come in; then those made here. */
export const inPlace = <T extends { id: string }>(list: T[]): T[] => {
  const at = (w: T) => (COLORED.includes(w.id) ? COLORED.indexOf(w.id) : COLORED.length)
  return [...list].sort((a, b) => at(a) - at(b))
}

/** Sets --c, the workspace color its lines use. */
export const wsColor = (id: string) => ({ '--c': COLORED.includes(id) ? `var(--${id})` : 'var(--fg)' }) as CSSProperties
export const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Memory of live windows, in GB, rounded to 0.1. */
export function liveMem(windows: { memGb: number; status: string }[]): number {
  return Math.round(windows.filter((w) => w.status === 'open').reduce((n, w) => n + w.memGb, 0) * 10) / 10
}

/** 17.5 -> "5:30 PM". */
export function clock12(h: number): string {
  const min = Math.round(h * 60)
  const hh = Math.floor(min / 60) % 24
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(min % 60).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`
}
export const hourTick = (h: number) => clock12(h).replace(':00', '')

/** 100 -> "1 h 40 min". */
export const span = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`)

type Ev = { day: number; start: number; end: number; title: string; ws: string; calendar?: string }
export const evWhen = (e: Ev, today = 0) => `${e.day === today ? '' : `${DAY[e.day]} `}${clock12(e.start)}`

/** The workspace an event belongs to: the one it names itself, else (live, where Google knows none) the one its calendar
 *  or its title names. */
export function wsOfEvent(e: Pick<Ev, 'ws' | 'title' | 'calendar'>, list: { id: string; name: string }[]): string | null {
  if (e.ws && list.some((w) => w.id === e.ws)) return e.ws
  const words = ` ${`${e.calendar ?? ''} ${e.title}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `
  return list.find((w) => words.includes(` ${w.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `))?.id ?? null
}

/** What the Map's lines carry: each workspace's next event, and the soonest of the others while there is room for them. */
export function nextLines<T extends Ev>(events: T[], list: { id: string; name: string }[], hour: number, today: number, most = 5): { e: T; ws: string | null }[] {
  const seen = new Set<string>()
  const coming = events
    .filter((e) => e.day > today || (e.day === today && e.start > hour))
    .sort((a, b) => a.day - b.day || a.start - b.start)
    .map((e) => ({ e, ws: wsOfEvent(e, list) }))
  const first = coming.filter((x) => x.ws && !seen.has(x.ws) && seen.add(x.ws)).slice(0, most)
  const rest = coming.filter((x) => !first.includes(x)).slice(0, Math.max(0, most - first.length))
  const order = (id: string | null) => list.findIndex((w) => w.id === id)
  // With one that belongs nowhere the list reads by time; else it is in the workspaces' order.
  return rest.length ? coming.filter((x) => first.includes(x) || rest.includes(x)) : first.sort((a, b) => order(a.ws) - order(b.ws))
}

/** Hours a day: what the calendar has, and the open to dos due that day. What is late counts today. */
export function weekHours(events: (Ev & { kind: string })[], todos: Pick<Todo, 'done' | 'when' | 'length'>[], today: number): { events: number; todos: number }[] {
  const dayOf = (when: string) => (when === 'Today' || isLate({ when }) ? today : DAY.indexOf(when))
  return DAY.map((_, i) => ({
    events: events.filter((e) => e.day === i && e.kind === 'event').reduce((n, e) => n + e.end - e.start, 0),
    // A weekday already past names the one of next week.
    todos: todos.filter((t) => !t.done && i >= today && dayOf(t.when) === i).reduce((n, t) => n + lengthMin(t.length) / 60, 0),
  }))
}
export const hours = (n: number) => `${Math.round(n * 10) / 10} h`

/** Open to dos in the order to do them: late first, longest late at the top, then today, then the days as they come. */
export function inOrder<T extends Pick<Todo, 'done' | 'when' | 'urgent'>>(todos: T[], today: number): T[] {
  const rank = (t: T) => {
    if (isLate(t)) return -Number(/(\d+)d/.exec(t.when)?.[1] ?? 1)
    if (t.when === 'Today') return 1
    const i = DAY.indexOf(t.when)
    return i < 0 ? 20 : 1 + ((i - today + 7) % 7 || 7)
  }
  return [...todos].sort((a, b) => Number(a.done) - Number(b.done) || rank(a) - rank(b) || Number(b.urgent) - Number(a.urgent))
}

// ---- notes as markdown

export type Md = { kind: 'h1' | 'h2' | 'p' | 'item' | 'blank'; text: string } | { kind: 'check'; text: string; done: boolean }
export function parseLine(l: string): Md {
  if (!l.trim()) return { kind: 'blank', text: l }
  if (l.startsWith('## ')) return { kind: 'h2', text: l.slice(3) }
  if (l.startsWith('# ')) return { kind: 'h1', text: l.slice(2) }
  const c = /^- \[( |x|X)\] (.*)$/.exec(l)
  if (c) return { kind: 'check', text: c[2], done: c[1] !== ' ' }
  return l.startsWith('- ') ? { kind: 'item', text: l.slice(2) } : { kind: 'p', text: l }
}

export function flipCheck(text: string, line: number): string {
  return text
    .split('\n')
    .map((l, i) => (i === line ? l.replace(/^- \[( |x|X)\]/, (_, x: string) => (x === ' ' ? '- [x]' : '- [ ]')) : l))
    .join('\n')
}

// ---- live values the gallery sample has none of

/** The server's slug of a problem, else one made from its name. */
export function problemSlugOf(v: { reviews: { problem: string; slug?: string }[]; attempts: { problem: string; slug?: string }[] }, problem: string): string {
  return [...v.reviews, ...v.attempts].find((x) => x.problem === problem && x.slug)?.slug ?? slug(problem)
}
export const hasNote = (v: { reviews: { problem: string; hasNote?: boolean }[]; attempts: { problem: string; hasNote?: boolean }[] }, problem: string) =>
  [...v.reviews, ...v.attempts].some((x) => x.problem === problem && x.hasNote)

type Days = { k: number; jobs: { job: string; k: number }[] }[] | undefined
/** Tokens per day, oldest first: the 30 the app holds, else the 14 of the view. */
export const dayValues = (month: Days, kept: number[]) => (month?.length ? month.map((x) => x.k) : kept)
/** The jobs of the day `ago` days back, most first; null when the data has no jobs per day. */
export function dayJobs(month: Days, ago: number): [string, number][] | null {
  if (!month?.length) return null
  return (month[month.length - 1 - ago]?.jobs ?? []).map((j): [string, number] => [j.job, j.k]).sort((a, b) => b[1] - a[1])
}

// ---- words and choices several pages share

export const isUrgent = (t: Todo) => !t.done && (t.urgent || isLate(t))

export const SIDE_TABS: readonly (readonly [NotesTabId, string])[] = [['links', 'Websites'], ['outline', 'Outline'], ['both', 'Linked'], ['recent', 'Recent'], ['history', 'History'], ['stats', 'Stats']]
export const RANGES = [[7, '7 days'], [14, '14 days'], [30, '30 days']] as const
/** The live run list reaches back days: a run of today carries a time of day. */
export const todays = <T extends { time: string }>(runs: T[]) => runs.filter((r) => /[AP]M$/.test(r.time))

/** Tokens by job today, most first. */
export function byJob(runs: { job: string; tokens: string }[]): [string, number][] {
  const m: Record<string, number> = {}
  for (const r of runs) m[r.job] = (m[r.job] ?? 0) + parseFloat(r.tokens)
  return Object.entries(m).sort((a, b) => b[1] - a[1])
}
