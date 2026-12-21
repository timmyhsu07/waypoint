// Contour: cross-sections. The day is a profile cut through time: events stand as ridges, free time lies in
// the valleys as water, the rest is open ground. The week stacks seven of these; pattern coverage is a
// column of strata, weakest first. Pure helpers, drawn by profiles.tsx.

import { DAY_END, DAY_START, type SampleEvent, type SamplePattern } from '../../sample'

export type BlockKind = 'event' | 'free' | 'ground' | 'deadline'
export type Block = { start: number; end: number; kind: BlockKind; title: string }

/** 1.6667 -> "1 h 40 min", 0.75 -> "45 min", 2 -> "2 h". */
export function durationLabel(hours: number): string {
  const m = Math.max(0, Math.round(hours * 60))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r} min`
  return r === 0 ? `${h} h` : `${h} h ${r} min`
}

/**
 * The day from `from` to `to` as touching blocks: events, free blocks, and open ground between them. Overlaps
 * keep the earlier block; deadlines are points and are left to the caller.
 */
export function dayBlocks(
  events: SampleEvent[],
  free: { start: number; end: number }[],
  from = DAY_START,
  to = DAY_END,
): Block[] {
  const raw: Block[] = [
    ...events.filter((e) => e.kind === 'event').map((e) => ({ start: e.start, end: e.end, kind: 'event' as const, title: e.title })),
    ...free.map((f) => ({ start: f.start, end: f.end, kind: 'free' as const, title: 'Free' })),
  ]
    .map((b) => ({ ...b, start: Math.max(from, b.start), end: Math.min(to, b.end) }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start)
  const out: Block[] = []
  let t = from
  for (const b of raw) {
    if (b.start < t) {
      if (b.end <= t) continue
      b.start = t
    }
    if (b.start > t) out.push({ start: t, end: b.start, kind: 'ground', title: '' })
    out.push(b)
    t = b.end
  }
  if (t < to) out.push({ start: t, end: to, kind: 'ground', title: '' })
  return out
}

/** Hours of a kind in a set of blocks. */
export function hoursOf(blocks: Block[], kind: BlockKind): number {
  return blocks.filter((b) => b.kind === kind).reduce((s, b) => s + (b.end - b.start), 0)
}

/** Relative height of each kind on a profile, 0 (lowest) to 1. */
export const LEVEL: Record<BlockKind, number> = { event: 1, ground: 0.38, free: 0, deadline: 1 }

/**
 * An SVG path along the blocks: flat tops joined by short slopes (`slope` hours wide), x from hours, y from
 * levels. Ends open (for a line); `closed` adds the base for a filled section.
 */
export function profilePath(
  blocks: Block[],
  x: (h: number) => number,
  y: (level: number) => number,
  slope = 0.12,
  closed: { base: number } | null = null,
): string {
  if (blocks.length === 0) return ''
  const pts: [number, number][] = []
  blocks.forEach((b, i) => {
    const lv = LEVEL[b.kind]
    const prev = i > 0 ? LEVEL[blocks[i - 1].kind] : lv
    const half = Math.min(slope, (b.end - b.start) / 2)
    if (i === 0 || prev === lv) pts.push([x(b.start), y(lv)])
    else pts.push([x(b.start + half), y(lv)])
    const next = i < blocks.length - 1 ? LEVEL[blocks[i + 1].kind] : lv
    if (i === blocks.length - 1 || next === lv) pts.push([x(b.end), y(lv)])
    else pts.push([x(b.end - half), y(lv)])
  })
  const d = pts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
  if (!closed) return d
  const first = pts[0]
  const last = pts[pts.length - 1]
  return `${d} L${last[0].toFixed(1)} ${closed.base.toFixed(1)} L${first[0].toFixed(1)} ${closed.base.toFixed(1)} Z`
}

/** The first event that starts after `nowH`. */
export function nextEvent(events: SampleEvent[], nowH: number): SampleEvent | null {
  return [...events].filter((e) => e.kind === 'event' && e.start > nowH).sort((a, b) => a.start - b.start)[0] ?? null
}

/** Review intervals in days: 1, 3, 7, 14, 30, then every 60. Step 1 is the first. */
export const INTERVAL_DAYS = [1, 3, 7, 14, 30, 60]

export function stepInterval(step: number): number {
  const i = Math.max(1, Math.round(step)) - 1
  return INTERVAL_DAYS[Math.min(i, INTERVAL_DAYS.length - 1)]
}

export type Stratum = SamplePattern & { share: number }

/** Patterns as strata, weakest first (lowest share, then fewest solved); ties keep the sample order. */
export function strata(patterns: SamplePattern[]): Stratum[] {
  return patterns
    .map((p, i) => ({ p: { ...p, share: p.total ? p.solved / p.total : 0 }, i }))
    .sort((a, b) => a.p.share - b.p.share || a.p.solved - b.p.solved || a.i - b.i)
    .map((x) => x.p)
}

/** A stepped outline down the right edge of the strata: each row as wide as its share. */
export function strataPath(rows: { share: number }[], width: number, rowH: number, x0 = 0): string {
  if (rows.length === 0) return ''
  const parts: string[] = [`M${x0} 0`]
  rows.forEach((r, i) => {
    const xr = x0 + r.share * width
    parts.push(`L${xr.toFixed(1)} ${(i * rowH).toFixed(1)}`, `L${xr.toFixed(1)} ${((i + 1) * rowH).toFixed(1)}`)
  })
  parts.push(`L${x0} ${(rows.length * rowH).toFixed(1)}`, 'Z')
  return parts.join(' ')
}

/** Sparkline-style profile for a series (e.g. tokens a day): points spread over `width`, top at `height`. */
export function seriesPath(values: number[], width: number, height: number, top = Math.max(...values, 1e-9)): string {
  if (values.length === 0) return ''
  const n = values.length
  return values
    .map((v, i) => {
      const x = n === 1 ? width / 2 : (i / (n - 1)) * width
      const y = height - (Math.max(0, v) / top) * height
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}
