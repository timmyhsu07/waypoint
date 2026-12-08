// N1: the Workspaces board. Boxes sit on a 25-px grid; a box not yet dragged goes into the first free spot,
// row by row, 25 px from its neighbours. Places are pixels, saved with PUT /api/nodes/{id}/place.

export const GRID = 25
export const MIN = { w: 250, h: 175 }
export const SIZE = { w: 350, h: 300 }

export type Rect = { x: number; y: number; w: number; h: number }
type Placeable = { id: number; x: number | null; y: number | null; w: number | null; h: number | null }

export function snap(n: number): number {
  return Math.max(0, Math.round(n / GRID) * GRID)
}

/** At least GRID px apart on one side. */
function apart(a: Rect, b: Rect): boolean {
  return a.x >= b.x + b.w + GRID || b.x >= a.x + a.w + GRID || a.y >= b.y + b.h + GRID || b.y >= a.y + a.h + GRID
}

/** Saved places as they are; every other box into the first free spot that fits in `width`, row by row. */
export function placeAll(boxes: Placeable[], width: number): Map<number, Rect> {
  const out = new Map<number, Rect>()
  const taken: Rect[] = []
  for (const b of boxes) {
    if (b.x === null || b.y === null || b.w === null || b.h === null) continue
    const r = { x: b.x, y: b.y, w: b.w, h: b.h }
    out.set(b.id, r)
    taken.push(r)
  }
  for (const b of boxes) {
    if (out.has(b.id)) continue
    const r = firstFree(taken, width)
    out.set(b.id, r)
    taken.push(r)
  }
  return out
}

function firstFree(taken: Rect[], width: number): Rect {
  const bottom = Math.max(0, ...taken.map((t) => t.y + t.h))
  for (let y = GRID; ; y += GRID) {
    for (let x = GRID; x === GRID || x + SIZE.w <= width - GRID; x += GRID) {
      const r = { x, y, ...SIZE }
      if (taken.every((t) => apart(r, t))) return r
    }
    if (y > bottom + GRID) return { x: GRID, y, ...SIZE } // never reached: below every box is free
  }
}

/**
 * What one drag saves: the dragged box's new place, plus the place every box not yet placed sits in now, so the
 * others stay put instead of filling the gap it left.
 */
export function placesToSave(boxes: Placeable[], rects: Map<number, Rect>, id: number, to: Rect): [number, Rect][] {
  const pins = boxes
    .filter((b) => b.id !== id && (b.x === null || b.y === null || b.w === null || b.h === null))
    .flatMap((b): [number, Rect][] => {
      const r = rects.get(b.id)
      return r ? [[b.id, r]] : []
    })
  return [[id, to], ...pins]
}

/** The rect dragged by (dx, dy), snapped, kept off the top and left edges. */
export function moved(r: Rect, dx: number, dy: number): Rect {
  return { ...r, x: snap(r.x + dx), y: snap(r.y + dy) }
}

/** The rect resized by (dx, dy) from its bottom-right corner, snapped, no smaller than MIN. */
export function resized(r: Rect, dx: number, dy: number): Rect {
  return { ...r, w: Math.max(MIN.w, snap(r.w + dx)), h: Math.max(MIN.h, snap(r.h + dy)) }
}

/** The board's size: 400 px past the furthest box, and at least the view. */
export function boardSize(rects: Rect[], view: { w: number; h: number }): { w: number; h: number } {
  const w = Math.max(view.w, ...rects.map((r) => r.x + r.w + 400))
  const h = Math.max(view.h, ...rects.map((r) => r.y + r.h + 400))
  return { w, h }
}

/**
 * A note's file name (without .md) from its title: only letters, digits, space, _ . - (the backend's NAME),
 * starting with a letter or digit, at most 57 characters so name.md stays within 60, and never empty.
 */
export function noteFileName(title: string): string {
  const name = title
    .replace(/[^A-Za-z0-9 _.-]+/g, ' ')
    .replace(/^[^A-Za-z0-9]+/, '')
    .slice(0, 57)
    .replace(/\s+/g, ' ')
    .trim()
  return name || 'Note'
}
