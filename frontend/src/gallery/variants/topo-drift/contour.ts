// Topo drift: the land's lines, from a height grid. One pass of marching squares over every level at once, each
// piece laid with the high ground on its left, then joined into whole lines. From that come index lines, dashed
// half lines on flat ground, closed basins (for hachures) and the streams that run down the valleys.

import type { Grid } from './field'

export type Line = {
  /** Height in field units. */
  z: number
  /** Which whole contour it is; half lines sit between n and n + 1. */
  n: number
  index: boolean
  half: boolean
  closed: boolean
  /** Closed around lower ground. */
  basin: boolean
  /** x, y pairs in grid units. */
  pts: Float32Array
}
export type Contours = { step: number; lines: Line[] }
export type Stream = { pts: Float32Array; size: number }

type Raw = { from: number[]; to: number[]; x: number[]; y: number[]; ex: number[]; ey: number[] }

/** The sides each corner pattern joins (0 top, 1 right, 2 bottom, 3 left), high ground on the left. */
const JOINS: number[][] = [[], [2, 3], [1, 2], [1, 3], [0, 1], [], [0, 2], [0, 3], [3, 0], [2, 0], [], [1, 0], [3, 1], [2, 1], [3, 2], []]

/** Lines at every multiple of `step`; with `half`, also between them where the ground is nearly flat. */
export function contours(g: Grid, step: number, half = true, only?: number): Contours {
  const { cols, rows, z } = g
  const unit = half ? step / 2 : step
  const per = half ? 2 : 1
  const levels = new Map<number, Raw>()
  const flat = step * 0.2
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i
      const a = z[k]
      const b = z[k + 1]
      const c = z[k + cols + 1]
      const d = z[k + cols]
      const lo = Math.min(a, b, c, d)
      const hi = Math.max(a, b, c, d)
      const n1 = Math.floor(hi / unit)
      for (let n = Math.floor(lo / unit); n <= n1; n++) {
        if (only !== undefined && n !== only) continue
        if (half && n & 1 && hi - lo > flat) continue
        const lv = n * unit
        const code = (a >= lv ? 8 : 0) | (b >= lv ? 4 : 0) | (c >= lv ? 2 : 0) | (d >= lv ? 1 : 0)
        if (code === 0 || code === 15) continue
        let raw = levels.get(n)
        if (!raw) levels.set(n, (raw = { from: [], to: [], x: [], y: [], ex: [], ey: [] }))
        const r = raw
        const put = (p: number, q: number) => {
          for (let e = 0; e < 2; e++) {
            const side = e ? q : p
            const X = e ? r.ex : r.x
            const Y = e ? r.ey : r.y
            const id = e ? r.to : r.from
            if (side === 0) { X.push(i + (lv - a) / (b - a)); Y.push(j); id.push(k * 2) }
            else if (side === 1) { X.push(i + 1); Y.push(j + (lv - b) / (c - b)); id.push((k + 1) * 2 + 1) }
            else if (side === 2) { X.push(i + (lv - d) / (c - d)); Y.push(j + 1); id.push((k + cols) * 2) }
            else { X.push(i); Y.push(j + (lv - a) / (d - a)); id.push(k * 2 + 1) }
          }
        }
        if (code === 10 || code === 5) {
          const high = (a + b + c + d) / 4 >= lv
          if (code === 10) { if (high) { put(1, 0); put(3, 2) } else { put(3, 0); put(1, 2) } }
          else if (high) { put(0, 3); put(2, 1) } else { put(0, 1); put(2, 3) }
        } else put(JOINS[code][0], JOINS[code][1])
      }
    }
  }
  const lines: Line[] = []
  const at = new Int32Array(cols * rows * 2 + 2).fill(-1)
  levels.forEach((raw, n) => {
    const isHalf = half && (n & 1) === 1
    const whole = Math.floor(n / per)
    for (const l of join(raw, at)) {
      if (l.pts.length / 2 < (isHalf ? 16 : 7)) continue
      lines.push({ z: n * unit, n: whole, index: !isHalf && whole % 5 === 0, half: isHalf, ...l })
    }
  })
  return { step, lines }
}

/** One level on its own (the waterline). */
export const levelLines = (g: Grid, level: number): Line[] => contours(g, level, false, 1).lines

function join(raw: Raw, at: Int32Array): { pts: Float32Array; closed: boolean; basin: boolean }[] {
  const n = raw.from.length
  const used = new Uint8Array(n)
  const hasPrev = new Uint8Array(n)
  for (let i = 0; i < n; i++) at[raw.from[i]] = i
  for (let i = 0; i < n; i++) {
    const t = at[raw.to[i]]
    if (t >= 0) hasPrev[t] = 1
  }
  const out: { pts: Float32Array; closed: boolean; basin: boolean }[] = []
  const walk = (start: number) => {
    const pts: number[] = []
    let i = start
    let last = start
    let area = 0
    while (i >= 0 && !used[i]) {
      used[i] = 1
      pts.push(raw.x[i], raw.y[i])
      area += raw.x[i] * raw.ey[i] - raw.ex[i] * raw.y[i]
      last = i
      i = at[raw.to[i]]
    }
    pts.push(raw.ex[last], raw.ey[last])
    const closed = i === start
    out.push({ pts: Float32Array.from(pts), closed, basin: closed && area > 0 })
  }
  for (let i = 0; i < n; i++) if (!hasPrev[i] && !used[i]) walk(i)
  for (let i = 0; i < n; i++) if (!used[i]) walk(i)
  for (let i = 0; i < n; i++) at[raw.from[i]] = -1
  return out
}

/** Streams: water let go on the slopes runs down the steepest way until it meets the lake, the edge or
 *  another stream; one that ends in a hollow is dropped. Its size is how many have joined it. */
export function streams(g: Grid, water: number, starts: { x: number; y: number }[]): Stream[] {
  const { cols, rows, z } = g
  const owner = new Map<number, number>()
  const out: { cells: number[]; size: number; into: number }[] = []
  for (const s of starts) {
    let k = Math.round(s.y * (rows - 1)) * cols + Math.round(s.x * (cols - 1))
    if (z[k] <= water) continue
    const cells = [k]
    const seen = new Set(cells)
    let ok = false
    let into = -1
    for (let guard = 0; guard < 900; guard++) {
      const i = k % cols
      const j = (k - i) / cols
      if (i < 2 || j < 2 || i > cols - 3 || j > rows - 3 || z[k] <= water) {
        ok = true
        break
      }
      // The steepest way down; from a hollow, look further out for lower ground.
      let best = -1
      let bestDrop = 0
      for (let R = 1; R <= 7 && best < 0; R++) {
        for (let dj = -R; dj <= R; dj++) {
          for (let di = -R; di <= R; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== R) continue
            const ni = i + di
            const nj = j + dj
            if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue
            const q = nj * cols + ni
            if (seen.has(q)) continue
            const drop = (z[k] - z[q]) / Math.hypot(di, dj)
            if (drop > bestDrop) {
              bestDrop = drop
              best = q
            }
          }
        }
      }
      if (best < 0) break
      k = best
      cells.push(k)
      seen.add(k)
      const o = owner.get(k)
      if (o !== undefined) {
        ok = true
        into = o
        break
      }
    }
    if (!ok || cells.length < 14) continue
    const id = out.length
    for (const c of cells) if (!owner.has(c)) owner.set(c, id)
    out.push({ cells, size: 1, into })
    for (let p = into; p >= 0; p = out[p].into) out[p].size++
  }
  // Smoothed, so a stream winds instead of stepping cell by cell.
  return out.map((o) => {
    const n = o.cells.length
    const pts = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      const R = Math.min(4, i, n - 1 - i)
      let sx = 0
      let sy = 0
      for (let d = -R; d <= R; d++) {
        sx += o.cells[i + d] % cols
        sy += Math.floor(o.cells[i + d] / cols)
      }
      pts[i * 2] = sx / (2 * R + 1)
      pts[i * 2 + 1] = sy / (2 * R + 1)
    }
    return { pts, size: o.size }
  })
}
