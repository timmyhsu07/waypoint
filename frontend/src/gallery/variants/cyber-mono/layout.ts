// Cyber mono: where things lie on the Map and the Workspaces board. Pure (helpers.test.ts). Nothing on a board may
// cover anything else: a moved box settles on the nearest free spot beside the boxes and panels in its way.

import type { View } from '../../kit/drag'

export type Rect = { x: number; y: number; w: number; h: number }
/** How far each thing was moved from its own place. */
export type Places = Record<string, [number, number]>

export const HUB_W = 302
export const HEAD_H = 32
const PAD_H = 22
const GUTTER = 34
const GAP = 20
const DROP = 26
export const STRIP_H = 104

/** The Map's default: Today on the left, one trunk line out of it, three boxes above and the rest below. The last
 *  column under the trunk is the panel dock; `strip` keeps a low row free under the boxes for Stats and Now playing. */
export function layout(W: number, H: number, lines: number[], strip: boolean) {
  const top = Math.max(1, ...lines.slice(0, 3))
  const low = Math.max(1, ...lines.slice(3, 5))
  const free = H - (strip ? STRIP_H + GAP : 0)
  const rowH = Math.max(24, Math.min(34, Math.floor((free - 2 * (DROP + HEAD_H + PAD_H)) / (top + low))))
  const tall = (n: number) => HEAD_H + PAD_H + n * rowH
  // Rows never shrink under 24 px: when the two rows of boxes need more than there is, each gets its share and scrolls.
  const fit = Math.min(1, (free - 2 * DROP) / (tall(top) + tall(low)))
  const topH = Math.floor(tall(top) * fit)
  const lowH = Math.floor(tall(low) * fit)
  const spare = Math.max(0, free - topH - lowH - 2 * DROP)
  const trunk = Math.round(spare / 2 + topH + DROP)
  const x0 = HUB_W + GUTTER
  const w = Math.floor((W - x0 - 2 * GAP) / 3)
  const col = (i: number) => x0 + i * (w + GAP)
  const rects: Rect[] = lines.map((n, i) => {
    const h = i < 5 ? Math.min(tall(n), i < 3 ? topH : lowH) : tall(n)
    if (i < 3) return { x: col(i), y: trunk - DROP - h, w, h }
    if (i < 5) return { x: col(i - 3), y: trunk + DROP, w, h }
    // Workspaces made here go under the first screen; Fit brings them into view.
    return { x: col((i - 5) % 3), y: H + DROP + Math.floor((i - 5) / 3) * (tall(8) + GAP), w, h }
  })
  const dock: Rect = { x: col(2), y: trunk + DROP, w, h: H - trunk - DROP }
  const strips: Rect[] = strip ? [0, 1].map((i) => ({ x: col(i), y: H - STRIP_H, w, h: STRIP_H })) : []
  return { trunk, rowH, rects, dock, strips, hub: { x: 0, y: 0, w: HUB_W, h: H } as Rect }
}

export const hits = (a: Rect, b: Rect, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

/** The free spot nearest to `r`: itself when nothing is in the way, else beside what is. */
export function settle(r: Rect, others: Rect[], gap = 10): Rect {
  const clear = (x: Rect) => !others.some((o) => hits(x, o, gap))
  if (clear(r)) return r
  const xs = [r.x, ...others.flatMap((o) => [o.x - r.w - gap, o.x + o.w + gap])]
  const ys = [r.y, ...others.flatMap((o) => [o.y - r.h - gap, o.y + o.h + gap])]
  let best = r
  let far = Infinity
  for (const x of xs)
    for (const y of ys) {
      const d = Math.hypot(x - r.x, y - r.y)
      if (d < far && clear({ ...r, x, y })) {
        best = { ...r, x, y }
        far = d
      }
    }
  return best
}

/** Everything where it lies: what was never moved keeps its place, moved things settle around it. */
export function settleAll(items: { id: string; home: Rect }[], places: Places, fixed: Rect[]): Record<string, Rect> {
  const out: Record<string, Rect> = {}
  for (const { id, home } of items) if (!places[id]) out[id] = home
  for (const { id, home } of items) {
    const by = places[id]
    if (by) out[id] = settle({ ...home, x: home.x + by[0], y: home.y + by[1] }, [...fixed, ...Object.values(out)])
  }
  return out
}

/** The right-angle wire from a port to a box, and where it lands. */
export function wire(r: Rect, from: { x: number; y: number }): { d: string; x: number; y: number } {
  const cx = Math.round(r.x + r.w / 2)
  if (from.y >= r.y && from.y <= r.y + r.h) {
    const x = from.x <= r.x ? r.x : r.x + r.w
    return { d: `M${from.x} ${from.y}H${x}`, x, y: from.y }
  }
  const y = from.y < r.y ? r.y : r.y + r.h
  return { d: `M${from.x} ${from.y}H${cx}V${y}`, x: cx, y }
}

/** The view that shows everything: 100% when it all lies on the first screen. */
export function fitView(rects: Rect[], W: number, H: number): View {
  const x0 = Math.min(0, ...rects.map((r) => r.x))
  const y0 = Math.min(0, ...rects.map((r) => r.y))
  const x1 = Math.max(W, ...rects.map((r) => r.x + r.w))
  const y1 = Math.max(H, ...rects.map((r) => r.y + r.h))
  const z = Math.max(0.25, Math.min(1, W / (x1 - x0), H / (y1 - y0)))
  return z === 1 ? { x: 0, y: 0, z: 1 } : { x: -x0 * z, y: -y0 * z, z }
}

function parse(text: string): [string, unknown][] {
  try {
    const p = JSON.parse(text || '{}') as unknown
    return p && typeof p === 'object' ? Object.entries(p) : []
  } catch {
    return []
  }
}
const nums = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x))

/** Saved places, or none when the text is not what this design wrote. */
export const readPlaces = (text: string) => Object.fromEntries(parse(text).filter(([, v]) => nums(v, 2))) as Places

/** Saved cards of the Workspaces board: x, y, width, height. */
export const readCards = (text: string): Record<string, Rect> =>
  Object.fromEntries(parse(text).filter(([, v]) => nums(v, 4)).map(([k, v]) => [k, { x: (v as number[])[0], y: (v as number[])[1], w: (v as number[])[2], h: (v as number[])[3] }]))
