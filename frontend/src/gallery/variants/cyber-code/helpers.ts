// Cyber code: pure helpers (tested in code.test.ts).
import type { CSSProperties } from 'react'
import type { NotesTabId } from '../../demo'
import { isLate, type Todo } from '../../kit/todo'

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Sets --c, the workspace color its lines use. */
export const wsColor = (id: string) => ({ '--c': `var(--${id}, var(--fg))` }) as CSSProperties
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

type Ev = { day: number; start: number; end: number; title: string; ws: string }
/** A workspace's next event this week, after `hour` on day 0. */
export function nextFor<T extends Ev>(events: T[], ws: string, hour: number): T | undefined {
  return events.filter((e) => e.ws === ws && (e.day > 0 || e.start > hour)).sort((a, b) => a.day - b.day || a.start - b.start)[0]
}
export const evWhen = (e: Ev) => `${e.day === 0 ? '' : `${DAY[e.day]} `}${clock12(e.start)}`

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

// ---- words and choices several pages share

export const whenText = (when: string) => (when.startsWith('Stale') ? `${when.slice(6)} late` : when)
export const isUrgent = (t: Todo) => !t.done && (t.urgent || isLate(t))

export const SIDE_TABS: readonly (readonly [NotesTabId, string])[] = [['links', 'links'], ['outline', 'outline'], ['both', 'both ways'], ['recent', 'recent'], ['history', 'history'], ['stats', 'stats']]
export const RANGES = [[7, '7d'], [14, '14d'], [30, '30d']] as const
/** Tokens by job today, most first. */
export function byJob(runs: { job: string; tokens: string }[]): [string, number][] {
  const m: Record<string, number> = {}
  for (const r of runs) m[r.job] = (m[r.job] ?? 0) + parseFloat(r.tokens)
  return Object.entries(m).sort((a, b) => b[1] - a[1])
}
