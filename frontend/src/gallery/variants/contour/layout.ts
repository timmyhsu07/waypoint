// Contour: where things sit. The five summits ring the lake the way Abstract's stations ring its dial (Research
// at the top, then clockwise); each summit's label hangs on the side away from the lake. Also the geometry for
// a workspace's rings (one band per window, as wide as its memory) and the label rows on the week's profiles.

import type { WorkspaceId } from '../../sample'
import { hash2, type Lake, type Summit } from './field'

/** Where a summit's label hangs from its peak mark. */
export type Anchor = 'right' | 'left' | 'below' | 'above'
export type Place = { id: WorkspaceId; x: number; y: number; anchor: Anchor; seed: number }

/** Clockwise from the top, as on Abstract's dial. Positions are shares of the map box. */
const WIDE: Place[] = [
  { id: 'research', x: 0.5, y: 0.15, anchor: 'right', seed: 11 },
  { id: 'academic', x: 0.84, y: 0.33, anchor: 'below', seed: 23 },
  { id: 'internships', x: 0.72, y: 0.8, anchor: 'below', seed: 37 },
  { id: 'realtorch', x: 0.28, y: 0.8, anchor: 'below', seed: 41 },
  { id: 'prep', x: 0.15, y: 0.37, anchor: 'below', seed: 53 },
]

/** On a phone the map is nearly square and labels are one line, so summits move toward the edges. */
const NARROW: Place[] = [
  { id: 'research', x: 0.5, y: 0.13, anchor: 'below', seed: 11 },
  { id: 'academic', x: 0.83, y: 0.36, anchor: 'below', seed: 23 },
  { id: 'internships', x: 0.72, y: 0.8, anchor: 'below', seed: 37 },
  { id: 'realtorch', x: 0.27, y: 0.8, anchor: 'below', seed: 41 },
  { id: 'prep', x: 0.17, y: 0.36, anchor: 'below', seed: 53 },
]

export function places(narrow: boolean): Place[] {
  return narrow ? NARROW : WIDE
}

// Clockwise gaps between the fixed peaks. Additional workspaces keep their
// slot when another is added. Use smaller gaps between slots once the first six are occupied.
const SLOTS = [[.74, .11], [.85, .59], [.5, .82], [.15, .59], [.29, .11], [.09, .13]] as const

export function addedPlace(id: string, index: number): Place {
  const [x, y] = SLOTS[index % SLOTS.length]
  const ring = Math.floor(index / SLOTS.length)
  const inset = ring === 0 ? 1 : .68 + .26 * ((ring * .618) % 1)
  return {
    id, x: ring ? .5 + (x - .5) * inset : x, y: ring ? .5 + (y - .5) * inset : y,
    anchor: 'below', seed: 61 + 7 * index,
  }
}

export function placesFor(ids: string[], narrow: boolean): Place[] {
  const known = places(narrow)
  let next = 0
  return ids.map((id) => known.find((p) => p.id === id) ?? addedPlace(id, next++))
}

export const LAKE_WIDE: Lake = { x: 0.5, y: 0.51, rx: 0.27, ry: 0.25 }
export const LAKE_NARROW: Lake = { x: 0.5, y: 0.5, rx: 0.3, ry: 0.22 }

/** A summit's footprint grows with the square root of its total memory, so area reads as memory. */
export function footprint(totalGb: number, narrow: boolean): number {
  return (narrow ? 0.13 : 0.12) * Math.sqrt(Math.max(0.2, totalGb))
}

/** The summits for a set of workspaces: height is live memory in GB, breadth is total memory. */
export function summits(ws: { id: WorkspaceId; liveGb: number; totalGb: number }[], narrow: boolean): Summit[] {
  const at = placesFor(ws.map((w) => w.id), narrow)
  return ws.map((w, i) => {
    const p = at[i]
    return { x: p.x, y: p.y, r: footprint(w.totalGb, narrow), h: Math.max(0, w.liveGb), seed: p.seed }
  })
}

/** Contour interval in GB for each density setting. */
export const INTERVALS: Record<string, number> = { fine: 0.05, standard: 0.1, sparse: 0.2 }

export function intervalFor(density: string): number {
  return INTERVALS[density] ?? INTERVALS.standard
}

/** "0.1 GB", "0.05 GB". */
export function gbLabel(gb: number): string {
  return `${Math.round(gb * 100) / 100} GB`
}

/** Compass bearing in degrees (0 is up, clockwise) from one point to another, in pixels. */
export function bearing(fromX: number, fromY: number, toX: number, toY: number): number {
  const deg = (Math.atan2(toX - fromX, -(toY - fromY)) * 180) / Math.PI
  return Math.round((deg + 360) % 360)
}

// ---- a workspace's summit, drawn as rings

export type Band = { index: number; inner: number; outer: number; mid: number }

/**
 * One band per window from the outside in, each as wide as its memory (in a share of `span`), the first
 * window outermost. `core` is the radius left open at the top for the summit mark.
 */
export function bands(memGb: number[], core: number, span: number): Band[] {
  const total = memGb.reduce((a, b) => a + b, 0) || 1
  let outer = core + span
  return memGb.map((m, index) => {
    const width = (m / total) * span
    const b = { index, outer, inner: outer - width, mid: outer - width / 2 }
    outer -= width
    return b
  })
}

/** A closed, slightly irregular ring as an SVG path (the same seed gives the same outline). */
export function ringPath(cx: number, cy: number, r: number, seed: number, wobble = 0.06, n = 72): string {
  const a1 = hash2(seed, 1, 3) * Math.PI * 2
  const a2 = hash2(seed, 2, 3) * Math.PI * 2
  const pts: string[] = []
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    const k = 1 + wobble * (0.6 * Math.sin(2 * t + a1) + 0.4 * Math.sin(3 * t + a2))
    const x = cx + Math.cos(t) * r * k
    const y = cy + Math.sin(t) * r * k * 0.86
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  return `${pts.join(' ')}Z`
}

/** The point on `ringPath`'s outline at angle t (radians), so a label can sit on its ring. */
export function ringPoint(cx: number, cy: number, r: number, seed: number, t: number, wobble = 0.06): { x: number; y: number } {
  const a1 = hash2(seed, 1, 3) * Math.PI * 2
  const a2 = hash2(seed, 2, 3) * Math.PI * 2
  const k = 1 + wobble * (0.6 * Math.sin(2 * t + a1) + 0.4 * Math.sin(3 * t + a2))
  return { x: cx + Math.cos(t) * r * k, y: cy + Math.sin(t) * r * k * 0.86 }
}

// ---- labels on a profile: a second row when a label would run into the one before it

export type Span = { start: number; end: number }

/** For labels starting at each span's start and `widths` long, the row each sits on (0 or 1, then 2...). */
export function labelRows(starts: number[], widths: number[], gap = 8): number[] {
  const ends: number[] = []
  return starts.map((x, i) => {
    let row = 0
    while (ends[row] !== undefined && x < ends[row] + gap) row++
    ends[row] = x + widths[i]
    return row
  })
}
