// V9 (F3): pure helpers for the Today, Calendar and Notes side panels. Local time; "now" is always a parameter.

import type { CalEvent, Task } from '../api'

const DAY_CELLS = 12
const DAY_HOURS = 16
const GUESS_MIN = 30

const pad = (n: number) => String(n).padStart(2, '0')
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** A timed event that counts as busy time. */
const counts = (e: CalEvent) => !e.all_day && !e.declined && !e.transparent

/** Minutes covered by the merged intervals of timed events inside [from, to). */
function busyMs(events: CalEvent[], from: number, to: number): number {
  const spans: [number, number][] = []
  for (const e of events) {
    if (!counts(e)) continue
    const s = Math.max(from, new Date(e.start).getTime())
    const f = Math.min(to, new Date(e.end).getTime())
    if (f > s) spans.push([s, f])
  }
  spans.sort((a, b) => a[0] - b[0])
  let total = 0
  let curS = 0
  let curE = 0
  let open = false
  for (const [s, f] of spans) {
    if (open && s <= curE) {
      curE = Math.max(curE, f)
    } else {
      if (open) total += curE - curS
      curS = s
      curE = f
      open = true
    }
  }
  if (open) total += curE - curS
  return total
}

/** `2h 10m`, `2h`, `45m`, `0m`. */
export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r}m`
  return r === 0 ? `${h}h` : `${h}h ${r}m`
}

export type FreeTime = { freeMin: number; dueMin: number; guessed: boolean; text: string }

export function freeTime(now: Date, events: CalEvent[], tasks: Task[]): FreeTime {
  const end = addDays(startOfDay(now), 1).getTime()
  const from = now.getTime()
  const left = Math.max(0, end - from)
  const freeMin = Math.max(0, Math.round((left - busyMs(events, from, end)) / 60_000))
  const today = dateKey(now)
  let dueMin = 0
  let guessed = false
  for (const t of tasks) {
    if (t.status !== 'open' || t.due !== today) continue
    if (t.minutes == null) {
      dueMin += GUESS_MIN
      guessed = true
    } else dueMin += t.minutes
  }
  const due = `${guessed ? '~' : ''}${formatDuration(dueMin)}`
  return { freeMin, dueMin, guessed, text: `${formatDuration(freeMin)} free · ${due} of to dos due` }
}

export type LoadRow = { date: string; label: string; hours: number; filled: number; hot: boolean; bar: string; text: string }

const LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

export function weekLoad(today: Date, events: CalEvent[], tasks: Task[]): LoadRow[] {
  const rows: LoadRow[] = []
  for (let i = 0; i < 7; i++) {
    const d = addDays(startOfDay(today), i)
    const key = dateKey(d)
    const from = d.getTime()
    const eventH = busyMs(events, from, addDays(d, 1).getTime()) / 3_600_000
    let taskMin = 0
    for (const t of tasks) if (t.status === 'open' && t.due === key) taskMin += t.minutes ?? 0
    const hours = eventH + taskMin / 60
    const hot = hours > DAY_HOURS
    const filled = hot ? DAY_CELLS - 1 : Math.min(DAY_CELLS - 1, Math.round((hours / DAY_HOURS) * DAY_CELLS))
    const bar = '█'.repeat(filled) + '▒'.repeat(DAY_CELLS - filled)
    rows.push({ date: key, label: LABELS[d.getDay()], hours, filled, hot, bar, text: `${(Math.round(hours * 10) / 10).toFixed(1).replace(/\.0$/, '')}h` })
  }
  return rows
}

export type MonthCell = { date: string; inMonth: boolean; today: boolean; dot: boolean; heavy: boolean }

/** Does the event touch the local day starting at d? */
function touches(e: CalEvent, d: Date): boolean {
  if (e.all_day) {
    const key = dateKey(d)
    const s = e.start.slice(0, 10)
    const f = e.end.slice(0, 10)
    return f > s ? key >= s && key < f : key === s
  }
  const from = d.getTime()
  const to = addDays(d, 1).getTime()
  const s = new Date(e.start).getTime()
  const f = new Date(e.end).getTime()
  return s < to && (f > from || s >= from)
}

export function miniMonth(year: number, month0: number, today: Date, events: CalEvent[]): MonthCell[][] {
  const first = new Date(year, month0, 1)
  const offset = (first.getDay() + 6) % 7
  const todayKey = dateKey(today)
  const rows: MonthCell[][] = []
  for (let w = 0; w < 6; w++) {
    const row: MonthCell[] = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(year, month0, 1 - offset + w * 7 + i)
      const key = dateKey(d)
      const dayEvents = events.filter((e) => !e.declined && touches(e, d))
      const heavy = busyMs(events, d.getTime(), addDays(d, 1).getTime()) / 3_600_000 > 8
      row.push({ date: key, inMonth: d.getMonth() === month0 && d.getFullYear() === year, today: key === todayKey, dot: dayEvents.length > 0, heavy })
    }
    rows.push(row)
  }
  return rows
}

export function prevMonth(year: number, month0: number): { year: number; month0: number } {
  return month0 === 0 ? { year: year - 1, month0: 11 } : { year, month0: month0 - 1 }
}

export function nextMonth(year: number, month0: number): { year: number; month0: number } {
  return month0 === 11 ? { year: year + 1, month0: 0 } : { year, month0: month0 + 1 }
}

/** Calls fn for each line outside a fenced code block, with its 0-based index. */
function eachOutsideFence(text: string, fn: (line: string, i: number) => void): void {
  let fence: string | null = null
  text.split('\n').forEach((line, i) => {
    const m = /^\s*(```|~~~)/.exec(line)
    if (m) {
      if (fence === null) fence = m[1]
      else if (fence === m[1]) fence = null
      return
    }
    if (fence === null) fn(line, i)
  })
}

export type Heading = { level: number; title: string; line: number }

/** ATX headings; `line` is 0-based. */
export function outline(text: string): Heading[] {
  const out: Heading[] = []
  eachOutsideFence(text, (line, i) => {
    const m = /^(#{1,6})[ \t]+(.*)$/.exec(line)
    if (!m) return
    const title = m[2].replace(/[ \t]+#+[ \t]*$/, '').replace(/^#+[ \t]*$/, '').trim()
    out.push({ level: m[1].length, title, line: i })
  })
  return out
}

const WIKI = /\[\[([^\]\n]{1,120})\]\]/g

export function linksOut(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const m of text.matchAll(WIKI)) {
    const name = m[1].split('|')[0].split('#')[0].trim()
    if (name && !seen.has(name)) {
      seen.add(name)
      out.push(name)
    }
  }
  return out
}

/** The page whose path (or file name) without .md equals name, any case; null if none. */
export function resolveLink(name: string, pagePaths: string[]): string | null {
  const n = name.trim().toLowerCase()
  const bare = (p: string) => p.replace(/\.md$/i, '').toLowerCase()
  for (const p of pagePaths) if (bare(p) === n) return p
  for (const p of pagePaths) if ((bare(p).split('/').pop() ?? '') === n) return p
  return null
}

export type PageStats = { words: number; open: number; done: number }

export function pageStats(text: string): PageStats {
  let words = 0
  let open = 0
  let done = 0
  eachOutsideFence(text, (line) => {
    const w = line.trim()
    if (w) words += w.split(/\s+/).length
    if (/^\s*[-*] \[ \]/.test(line)) open++
    else if (/^\s*[-*] \[[xX]\]/.test(line)) done++
  })
  return { words, open, done }
}

export function relTime(ms: number, now: number): string {
  const min = Math.floor(Math.max(0, now - ms) / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

