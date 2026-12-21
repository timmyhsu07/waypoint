// Block grid: small pure helpers for the screens (times, meters, linked to dos). Tested in helpers.test.ts.

import { DAY_END, DAY_START, type SampleEvent, type SampleNote, type SamplePattern, type WorkspaceId } from '../../sample'

/** 1.6667 -> "1 h 40 min", 2 -> "2 h", 0.5 -> "30 min". */
export function durationLabel(hours: number): string {
  const total = Math.max(0, Math.round(hours * 60))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** The first event today (day 0) that starts after `now`. */
export function nextEvent(events: SampleEvent[], now: number): SampleEvent | null {
  const later = events.filter((e) => e.day === 0 && e.start > now).sort((a, b) => a.start - b.start)
  return later[0] ?? null
}

/** Free hours left today after `now`. */
export function freeLeft(free: { start: number; end: number }[], now: number): number {
  return free.reduce((sum, f) => sum + Math.max(0, f.end - Math.max(f.start, now)), 0)
}

/** Position of an hour on the 8 AM to 10 PM day, as a percentage. */
export function dayPct(h: number): number {
  return ((Math.min(DAY_END, Math.max(DAY_START, h)) - DAY_START) / (DAY_END - DAY_START)) * 100
}

/** A meter of `n` cells for a share 0 to 1: each cell full, half or empty. */
export function meterCells(share: number, n: number): ('full' | 'half' | 'empty')[] {
  const v = Math.max(0, Math.min(1, share)) * n
  return Array.from({ length: n }, (_, i) => (v >= i + 1 ? 'full' : v >= i + 0.5 ? 'half' : 'empty'))
}

/** Deadlines of the week in day and time order. */
export function deadlines(events: SampleEvent[]): SampleEvent[] {
  return events.filter((e) => e.kind === 'deadline').sort((a, b) => a.day - b.day || a.start - b.start)
}

/** Patterns from the weakest (lowest share solved) to the strongest; ties keep their order. */
export function weakestFirst(patterns: SamplePattern[]): SamplePattern[] {
  return patterns
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.solved / a.p.total - b.p.solved / b.p.total || a.i - b.i)
    .map((x) => x.p)
}

const FOLDER_WS: Record<string, WorkspaceId> = {
  Research: 'research',
  Academic: 'academic',
  Internships: 'internships',
  RealTorch: 'realtorch',
  Prep: 'prep',
}

const words = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

/** True when two titles start with the same two words ("UMAP ablation, 3 seeds" ~ "UMAP ablation with 3 seeds"). */
export function sameTask(a: string, b: string): boolean {
  const x = words(a).slice(0, 2).join(' ')
  const y = words(b).slice(0, 2).join(' ')
  return x !== '' && x === y
}

/** A note's linked to dos: its folder's workspace's to dos, or for other folders the to dos its checklist names. */
export function linkedTodos<T extends { text: string; ws: WorkspaceId }>(note: SampleNote, todos: T[]): T[] {
  const ws = FOLDER_WS[note.folder]
  if (ws) return todos.filter((t) => t.ws === ws)
  const checks = note.blocks.filter((b) => b.kind === 'check').map((b) => b.text)
  return todos.filter((t) => checks.some((c) => sameTask(c, t.text)))
}

/** Group items by a key, keeping first-seen order. */
export function groupBy<T>(items: T[], key: (t: T) => string): { key: string; items: T[] }[] {
  const out: { key: string; items: T[] }[] = []
  for (const it of items) {
    const k = key(it)
    const g = out.find((x) => x.key === k)
    if (g) g.items.push(it)
    else out.push({ key: k, items: [it] })
  }
  return out
}
