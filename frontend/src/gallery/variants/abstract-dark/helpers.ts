// Abstract, white on black: small pure helpers for the instrument frame (the day scale, the ring of
// workspaces, the agenda, the screen keys, a note's linked to dos). Tested in helpers.test.ts.

import { SCREENS, clockOf, type Screen } from '../../demo'
import { DAY_END, DAY_START, type SampleEvent, type WorkspaceId } from '../../sample'

/** Where an hour sits on the 8 AM to 10 PM scale, 0 to 1. */
export function dayFrac(h: number): number {
  const c = Math.min(DAY_END, Math.max(DAY_START, h))
  return (c - DAY_START) / (DAY_END - DAY_START)
}

/** 1.6667 -> "1 h 40 min", 0.75 -> "45 min", 2 -> "2 h". */
export function durationLabel(hours: number): string {
  const m = Math.max(0, Math.round(hours * 60))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r} min`
  return r === 0 ? `${h} h` : `${h} h ${r} min`
}

/** The first event that starts after `nowH`. */
export function nextEvent(events: SampleEvent[], nowH: number): SampleEvent | null {
  return [...events].filter((e) => e.start > nowH).sort((a, b) => a.start - b.start)[0] ?? null
}

export type AgendaRow = {
  start: number
  end: number
  title: string
  kind: 'event' | 'free'
  ws: WorkspaceId | null
  /** 'past' ended before now, 'now' contains now, 'next' is the next event, 'later' the rest. */
  when: 'past' | 'now' | 'next' | 'later'
}

/** Events and free blocks in time order, each marked against now. */
export function agenda(events: SampleEvent[], free: { start: number; end: number }[], nowH: number): AgendaRow[] {
  const next = nextEvent(events, nowH)
  const rows: Omit<AgendaRow, 'when'>[] = [
    ...events.map((e) => ({ start: e.start, end: e.end, title: e.title, kind: 'event' as const, ws: e.ws })),
    ...free.map((f) => ({ start: f.start, end: f.end, title: 'Free', kind: 'free' as const, ws: null })),
  ]
  return rows
    .sort((a, b) => a.start - b.start)
    .map((r): AgendaRow => ({
      ...r,
      when: r.end <= nowH ? 'past' : r.start <= nowH ? 'now' : next && r.kind === 'event' && r.start === next.start ? 'next' : 'later',
    }))
}

/** A point on the ring of `n` stations, the first at the top, going clockwise. x and y are -1 to 1. */
export function ringPoint(i: number, n: number): { x: number; y: number; deg: number; side: 'top' | 'right' | 'left' } {
  const deg = -90 + (360 / n) * i
  const rad = (deg * Math.PI) / 180
  const x = Math.round(Math.cos(rad) * 1000) / 1000
  const y = Math.round(Math.sin(rad) * 1000) / 1000
  const side = Math.abs(x) < 0.2 && y < 0 ? 'top' : x >= 0 ? 'right' : 'left'
  return { x, y, deg, side }
}

/** Number keys 1 to 8 pick a screen in the app's order. */
export function screenForKey(key: string): Screen | null {
  const n = Number(key)
  if (!Number.isInteger(n) || key.length !== 1 || n < 1 || n > SCREENS.length) return null
  return SCREENS[n - 1].id
}

/** One step along the screens, wrapping at both ends. */
export function stepScreen(from: Screen, by: number): Screen {
  const i = SCREENS.findIndex((s) => s.id === from)
  return SCREENS[(i + by + SCREENS.length) % SCREENS.length].id
}

const STOP = new Set(['the', 'and', 'with', 'for', 'run', 'redo', 'log', 'prep', 'review', 'write'])
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))

const FOLDER_WS: Record<string, WorkspaceId> = {
  Research: 'research',
  Academic: 'academic',
  Internships: 'internships',
  RealTorch: 'realtorch',
}

type NoteLike = { title: string; folder: string; blocks: ({ kind: 'check'; text: string } | { kind: 'p' | 'h'; text: string })[] }

/**
 * The to dos a note is about: those sharing two words with its title or a checklist line; with none, the to dos
 * of the workspace its folder belongs to.
 */
export function linkedTodos<T extends { id: string; text: string; ws: WorkspaceId }>(note: NoteLike, todos: T[]): T[] {
  const lines = [note.title, ...note.blocks.filter((b) => b.kind === 'check').map((b) => b.text)].map(words)
  const byWords = todos.filter((t) => {
    const tw = new Set(words(t.text))
    return lines.some((l) => l.filter((w) => tw.has(w)).length >= 2)
  })
  if (byWords.length > 0) return byWords
  const ws = FOLDER_WS[note.folder]
  return ws ? todos.filter((t) => t.ws === ws) : []
}

/** Memory of a workspace's live windows, in GB. */
export function liveMemGb(windows: { memGb: number; mode: 'live' | 'asleep' }[]): number {
  return Math.round(windows.filter((w) => w.mode === 'live').reduce((a, w) => a + w.memGb, 0) * 100) / 100
}

/** The shown moment's words, from the data's `now` (epoch ms): "Mon 14 Dec", "Monday, 14 December", "5:20 PM". */
export function nowOf(ms: number) {
  const c = clockOf(ms)
  const dt = new Date(ms)
  const weekday = dt.toLocaleString('en-US', { weekday: 'long' })
  const month = dt.toLocaleString('en-US', { month: 'long' })
  return {
    iso: c.iso,
    hour: c.hour,
    time: c.time,
    dateShort: `${weekday.slice(0, 3)} ${c.date} ${month.slice(0, 3)}`,
    dateLong: `${weekday}, ${c.date} ${month}`,
    /** 0 for Monday through 6 for Sunday. */
    dayIdx: (dt.getDay() + 6) % 7,
    month,
    year: c.year,
    date: c.date,
  }
}
export type NowWords = ReturnType<typeof nowOf>

/** "Mon 14" for the day `by` days after the Monday of the shown week. */
export function dayHead(ms: number, by: number): string {
  const m = clockOf(ms).monday
  const dt = new Date(m.getFullYear(), m.getMonth(), m.getDate() + by)
  return `${dt.toLocaleString('en-US', { weekday: 'short' })} ${dt.getDate()}`
}

/** How many days a calendar date is after the Monday of the shown week (negative before it). */
export function daysFromMonday(ms: number, year: number, month: number, day: number): number {
  const m = clockOf(ms).monday
  return Math.round((Date.UTC(year, month, day) - Date.UTC(m.getFullYear(), m.getMonth(), m.getDate())) / 86400000)
}

// Five permanent stations, with empty spaces between them for new workspaces.
const stations = ['research', 'academic', 'internships', 'realtorch', 'prep']
const slots = [0, 2, 4, 7, 9, 1, 3, 5, 6, 8, 10]

export function mapLayout(workspaces: readonly { id: string }[]) {
  let added = 0
  const indices = workspaces.map(({ id }) => {
    const fixed = stations.indexOf(id)
    return fixed < 0 ? stations.length + added++ : fixed
  })
  // Adjacent centers must be farther apart than the diagonal of a 236 × 210 card.
  const radius = 590
  const ring = (i: number) => Math.floor(i / slots.length)
  const outer = radius + ring(stations.length + added - 1) * 330
  const center = { x: outer + 140, y: outer + 115 }
  const extent = { w: center.x * 2, h: center.y * 2 }
  const place = (index: number) => {
    const i = indices[index]
    const pt = ringPoint(slots[i % slots.length], slots.length)
    const r = radius + ring(i) * 330
    return { x: center.x + pt.x * r - 118, y: center.y + pt.y * r - 105, w: 236, h: 210 }
  }
  return { extent, center, place }
}
