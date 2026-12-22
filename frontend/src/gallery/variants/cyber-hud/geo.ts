// Cyber HUD: the map's geometry, kept pure (tested in geo.test.ts). A plan grid seen from above at 2:1; every
// place is a fixed point on it, in field units around Today at 0, 0.

export type Pt = { x: number; y: number }
export type View = { k: number; x: number; y: number }

/** Half width and half depth of a place's footprint. */
export const HALF_W = 76
export const HALF_D = 38
/** Slab height for 1 GB of an open window; an asleep window is a thin plate. */
export const PX_PER_GB = 96
export const PLATE = 9

export const PLACES: Record<string, Pt> = {
  research: { x: -190, y: -185 },
  academic: { x: 190, y: -215 },
  internships: { x: 215, y: 85 },
  realtorch: { x: -205, y: 125 },
  prep: { x: 10, y: 275 },
}

/** Everything drawn at fit, labels included. */
export const BOUNDS = { x0: -300, x1: 316, y0: -370, y1: 412 }
export const MIN_K = 0.6
export const MAX_K = 2.2

/** Slabs from the ground up: asleep plates at the bottom, open windows stacked above them. */
export function slabs(windows: { memGb: number; mode: 'live' | 'asleep'; index: number }[]) {
  let z = 0
  return [...windows]
    .sort((a, b) => Number(a.mode === 'live') - Number(b.mode === 'live'))
    .map((w) => {
      const h = w.mode === 'live' ? w.memGb * PX_PER_GB : PLATE
      const s = { index: w.index, live: w.mode === 'live', z0: z, z1: z + h - 3 }
      z += h
      return s
    })
}

export const points = (list: Pt[]) => list.map((p) => `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10}`).join(' ')

/** A route from Today to a place that only runs along the grid's two directions, in `steps` zigzags. */
export function route(to: Pt, steps: number, firstAxis: 'a' | 'b'): Pt[] {
  const a = to.y + to.x / 2
  const b = to.y - to.x / 2
  const at = (u: number, v: number): Pt => ({ x: u - v, y: (u + v) / 2 })
  const out = [at(0, 0)]
  for (let i = 0; i < steps; i++) {
    out.push(firstAxis === 'a' ? at((a * (i + 1)) / steps, (b * i) / steps) : at((a * i) / steps, (b * (i + 1)) / steps))
    out.push(at((a * (i + 1)) / steps, (b * (i + 1)) / steps))
  }
  return out
}

/** The view that shows everything in a field of w x h whose right `inset` px are covered. */
export function fit(w: number, h: number, inset: number): View {
  const aw = Math.max(200, w - inset)
  const bw = BOUNDS.x1 - BOUNDS.x0
  const bh = BOUNDS.y1 - BOUNDS.y0
  const k = Math.max(MIN_K, Math.min(1.3, aw / bw, h / bh))
  return { k, x: aw / 2 - ((BOUNDS.x0 + BOUNDS.x1) / 2) * k, y: h / 2 - ((BOUNDS.y0 + BOUNDS.y1) / 2) * k }
}

/** Zooms by `f` and keeps the field point under (cx, cy) still. */
export function zoomAt(v: View, f: number, cx: number, cy: number): View {
  const k = Math.max(MIN_K, Math.min(MAX_K, v.k * f))
  return { k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k }
}

/** The closest place in the direction of an arrow key, or the same one when there is none. */
export function neighbor(ids: string[], from: string, dx: number, dy: number): string {
  const p = PLACES[from]
  let best = from
  let bestCost = Infinity
  for (const id of ids) {
    const q = PLACES[id]
    if (!q || id === from) continue
    const along = (q.x - p.x) * dx + (q.y - p.y) * dy
    const across = Math.abs((q.x - p.x) * dy) + Math.abs((q.y - p.y) * dx)
    if (along < 20) continue
    const cost = along + across * 1.5
    if (cost < bestCost) {
      best = id
      bestCost = cost
    }
  }
  return best
}
