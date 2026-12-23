// Cyber code: pure helpers (tested in code.test.ts).
import type { CSSProperties } from 'react'
import { addDays } from '../../kit/rules'
import type { NotesTabId } from '../../demo'
import { isLate, type Todo } from '../../kit/todo'

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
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

/** Position of an hour on a strip that runs from `from` to `to`, 0 to 1, clamped. */
export const along = (h: number, from: number, to: number) => Math.max(0, Math.min(1, (h - from) / (to - from)))

/** 100 -> "1h 40m". */
export const span = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}` : `${min}m`)

export function bar(share: number, cells: number): [string, string] {
  const n = Math.round(Math.max(0, Math.min(1, share)) * cells)
  return ['█'.repeat(n), '░'.repeat(cells - n)]
}

export function spark(vals: number[]): string {
  const max = Math.max(...vals, 1e-9)
  return vals.map((v) => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor((v / max) * 7.999))]).join('')
}

/** Events of a day whose labels would run into each other: each takes one line, 0 or 1, instead of two. `perHour` is how
 *  many letters an hour has room for. The rest are not in the map and keep their time over their title. */
export function crowded<T extends { start: number; title: string }>(events: T[], perHour: number): Map<T, 0 | 1> {
  const out = new Map<T, 0 | 1>()
  const list = [...events].sort((a, b) => a.start - b.start)
  list.forEach((e, i) => {
    const before = list[i - 1]
    if (!before || (e.start - before.start) * perHour >= Math.max(before.title.length, 8) + 1) return
    if (!out.has(before)) out.set(before, 0)
    out.set(e, out.get(before) === 0 ? 1 : 0)
  })
  return out
}

type Ev = { day: number; start: number; end: number; title: string; ws: string }
/** A workspace's next event this week, after `hour` on the day `today` (Monday 0). */
export function nextFor<T extends Ev>(events: T[], ws: string, hour: number, today = 0): T | undefined {
  return events.filter((e) => e.ws === ws && (e.day > today || (e.day === today && e.start > hour))).sort((a, b) => a.day - b.day || a.start - b.start)[0]
}
export const evWhen = (e: Ev, today = 0) => `${e.day === today ? '' : `${DAY[e.day]} `}${clock12(e.start)}`

/** The sun as rows of text cells: each hour's row width in cells, so the disc is `rows` tall. */
export function sunRows(rows: number, cells: number): number[] {
  return Array.from({ length: rows }, (_, i) => {
    const y = ((i + 0.5) / rows) * 2 - 1
    return Math.max(2, Math.round((Math.sqrt(1 - y * y) * cells) / 2) * 2)
  })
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

export const whenText = (when: string) => (when.startsWith('Stale') ? `${when.slice(6)} late` : when)
export const isUrgent = (t: Todo) => !t.done && (t.urgent || isLate(t))

export const SIDE_TABS: readonly (readonly [NotesTabId, string])[] = [['links', 'links'], ['outline', 'outline'], ['both', 'both ways'], ['recent', 'recent'], ['history', 'history'], ['stats', 'stats']]
export const RANGES = [[7, '7d'], [14, '14d'], [30, '30d']] as const
/** The live run list reaches back days: a run of today carries a time of day. */
export const todays = <T extends { time: string }>(runs: T[]) => runs.filter((r) => /[AP]M$/.test(r.time))

/** Tokens by job today, most first. */
export function byJob(runs: { job: string; tokens: string }[]): [string, number][] {
  const m: Record<string, number> = {}
  for (const r of runs) m[r.job] = (m[r.job] ?? 0) + parseFloat(r.tokens)
  return Object.entries(m).sort((a, b) => b[1] - a[1])
}
