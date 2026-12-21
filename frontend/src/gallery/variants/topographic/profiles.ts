// Topographic: the pure geometry under each page's foreground. A page stands on a profile of its own data
// where it has one (the day, the week, pattern coverage) and on a cross-section of the real land where it
// doesn't; its ground is a plan-view contour map of the same land. Everything here returns SVG path data in
// CSS px, so it can be tested without a browser.

import { WATER, heightAt } from './terrain/world'

export type Block = { start: number; end: number; peak?: boolean }

const f = (v: number) => Math.round(v * 10) / 10

/**
 * A profile across [from, to] hours: flat at `base`, rising to `top` over each block with sloped shoulders
 * (free time stays flat), or to a sharp peak at `peakTop` for a deadline.
 */
export function blockProfile(
  blocks: Block[],
  x: (h: number) => number,
  base: number,
  top: number,
  peakTop: number,
  from: number,
  to: number,
  shoulder = 0.18,
): string {
  const sorted = [...blocks].sort((a, b) => a.start - b.start)
  let d = `M ${f(x(from))} ${f(base)}`
  for (const b of sorted) {
    if (b.peak) {
      const m = (b.start + b.end) / 2
      d += ` L ${f(x(m - 0.45))} ${f(base)} L ${f(x(m))} ${f(peakTop)} L ${f(x(m + 0.45))} ${f(base)}`
    } else {
      const s = Math.max(from, b.start - shoulder)
      const e = Math.min(to, b.end + shoulder)
      d += ` L ${f(x(s))} ${f(base)}`
      d += ` C ${f(x(b.start - shoulder / 2))} ${f(base)} ${f(x(b.start - shoulder / 2))} ${f(top)} ${f(x(b.start))} ${f(top)}`
      d += ` L ${f(x(b.end))} ${f(top)}`
      d += ` C ${f(x(b.end + shoulder / 2))} ${f(top)} ${f(x(b.end + shoulder / 2))} ${f(base)} ${f(x(e))} ${f(base)}`
    }
  }
  return `${d} L ${f(x(to))} ${f(base)}`
}

/** Closes an open profile (from left to right) down to `bottom`, for a fill. */
export function closeBelow(d: string, x0: number, x1: number, bottom: number): string {
  return `${d} L ${f(x1)} ${f(bottom)} L ${f(x0)} ${f(bottom)} Z`
}

export type Pt = { x: number; y: number }

/** A smooth curve through the points (Catmull-Rom as cubic Beziers). */
export function smoothPath(pts: Pt[], tension = 0.5): string {
  if (pts.length === 0) return ''
  let d = `M ${f(pts[0].x)} ${f(pts[0].y)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const k = tension / 3
    const c1 = { x: p1.x + (p2.x - p0.x) * k, y: p1.y + (p2.y - p0.y) * k }
    const c2 = { x: p2.x - (p3.x - p1.x) * k, y: p2.y - (p3.y - p1.y) * k }
    d += ` C ${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(p2.x)} ${f(p2.y)}`
  }
  return d
}

/**
 * A ridge with one summit per value (0 to 1), evenly spaced across [x0, x1]: summit i stands at
 * base - (minRise + v * rise), and the saddle between two summits dips to a share of the lower one.
 * Returns the summits (for labels) and the points the ridge line runs through.
 */
export function ridge(values: number[], x0: number, x1: number, base: number, rise: number, minRise = 14, saddle = 0.42) {
  const n = values.length
  const step = (x1 - x0) / Math.max(1, n)
  const summits: Pt[] = values.map((v, i) => ({ x: x0 + step * (i + 0.5), y: base - (minRise + Math.max(0, Math.min(1, v)) * rise) }))
  const pts: Pt[] = [{ x: x0, y: base }]
  summits.forEach((s, i) => {
    if (i > 0) {
      const prev = summits[i - 1]
      const low = Math.max(prev.y, s.y)
      pts.push({ x: (prev.x + s.x) / 2, y: base - (base - low) * saddle })
    } else {
      pts.push({ x: x0 + step * 0.12, y: base - (base - s.y) * 0.25 })
    }
    pts.push(s)
  })
  const last = summits[n - 1]
  if (last) pts.push({ x: x1 - step * 0.12, y: base - (base - last.y) * 0.25 })
  pts.push({ x: x1, y: base })
  return { summits, pts, step }
}

/** Heights of the land along a straight line, n + 1 samples from a to b (world units). */
export function sectionHeights(a: [number, number], b: [number, number], n: number): number[] {
  const out: number[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    out.push(heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
  }
  return out
}

export type Section = {
  /** The land's outline, left to right. */
  line: string
  /** The land below the outline, closed at the bottom. */
  fill: string
  /** Open water: the surface at the water line down to the bed, as closed shapes. */
  water: string
  /** Screen row of the water line. */
  waterY: number
  /** Screen row of a world height, for tint stops. */
  yOf: (z: number) => number
}

/**
 * A cross-section of the land drawn across a box `w` wide: the lowest ground sits on `base`, and heights
 * scale so the highest reaches `top` (never more than `maxPx` per world unit).
 */
export function sectionPath(heights: number[], w: number, top: number, base: number, bottom: number, maxPx = 60): Section {
  const n = heights.length - 1
  const lo = Math.min(WATER - 0.4, ...heights)
  const hi = Math.max(WATER + 0.5, ...heights)
  const k = Math.min(maxPx, (base - top) / Math.max(0.2, hi - lo))
  const yOf = (z: number) => base - (z - lo) * k
  const xs = heights.map((_, i) => (i / n) * w)
  const pts = heights.map((h, i) => ({ x: xs[i], y: yOf(h) }))
  const line = smoothPath(pts, 0.4)
  const fill = closeBelow(line, 0, w, bottom)
  // Water: the runs where the ground is below the water line, cut at the crossings.
  const wy = yOf(WATER)
  let water = ''
  let i = 0
  while (i < heights.length) {
    if (heights[i] >= WATER) {
      i++
      continue
    }
    const s = i
    while (i < heights.length && heights[i] < WATER) i++
    const e = i - 1
    const xa = s > 0 ? xs[s - 1] + ((xs[s] - xs[s - 1]) * (heights[s - 1] - WATER)) / (heights[s - 1] - heights[s]) : 0
    const xb = e < n ? xs[e] + ((xs[e + 1] - xs[e]) * (WATER - heights[e])) / (heights[e + 1] - heights[e]) : w
    let d = `M ${f(xa)} ${f(wy)}`
    for (let j = s; j <= e; j++) d += ` L ${f(xs[j])} ${f(yOf(heights[j]))}`
    water += `${d} L ${f(xb)} ${f(wy)} Z `
  }
  return { line, fill, water: water.trim(), waterY: wy, yOf }
}

/**
 * Plan-view contours of the land under a page, drawn into a w x h px box (marching squares on a grid every
 * `cell` px): the box's top-left corner stands at world (x0, yTop) and each px is `s` world units; going down
 * the page walks south, toward the viewer. Every fifth level is major. Returns two path strings.
 */
export function planContours(x0: number, yTop: number, s: number, w: number, h: number, cell = 10, step = 0.32): { minor: string; major: string } {
  const nx = Math.max(2, Math.ceil(w / cell))
  const ny = Math.max(2, Math.ceil(h / cell))
  const z = new Float32Array((nx + 1) * (ny + 1))
  let lo = Infinity
  let hi = -Infinity
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const v = heightAt(x0 + i * cell * s, yTop - j * cell * s)
      z[j * (nx + 1) + i] = v
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
    }
  }
  const minor: string[] = []
  const major: string[] = []
  const l0 = Math.max(0, Math.ceil((lo - WATER) / step))
  const l1 = Math.floor((hi - WATER) / step)
  const ex = [0, 0, 0, 0, 0, 0, 0, 0]
  const corners = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = z[j * (nx + 1) + i]
      const b = z[j * (nx + 1) + i + 1]
      const c = z[(j + 1) * (nx + 1) + i + 1]
      const d = z[(j + 1) * (nx + 1) + i]
      const cmin = Math.min(a, b, c, d)
      const cmax = Math.max(a, b, c, d)
      const X = i * cell
      const Y = j * cell
      corners[0][0] = X
      corners[0][1] = Y
      corners[0][2] = a
      corners[1][0] = X + cell
      corners[1][1] = Y
      corners[1][2] = b
      corners[2][0] = X + cell
      corners[2][1] = Y + cell
      corners[2][2] = c
      corners[3][0] = X
      corners[3][1] = Y + cell
      corners[3][2] = d
      for (let li = Math.max(l0, Math.ceil((cmin - WATER) / step)); li <= l1; li++) {
        const lv = WATER + li * step
        if (lv >= cmax) break
        if (lv <= cmin) continue
        let m = 0
        for (let e = 0; e < 4; e++) {
          const p = corners[e]
          const q = corners[(e + 1) % 4]
          if ((p[2] - lv) * (q[2] - lv) < 0) {
            const t = (lv - p[2]) / (q[2] - p[2])
            ex[m * 2] = p[0] + (q[0] - p[0]) * t
            ex[m * 2 + 1] = p[1] + (q[1] - p[1]) * t
            m++
          }
        }
        const out = li % 5 === 0 ? major : minor
        if (m >= 2) out.push(`M${f(ex[0])} ${f(ex[1])}L${f(ex[2])} ${f(ex[3])}`)
        if (m === 4) out.push(`M${f(ex[4])} ${f(ex[5])}L${f(ex[6])} ${f(ex[7])}`)
      }
    }
  }
  return { minor: minor.join(''), major: major.join('') }
}

/** "2 h 15 min", "45 min", "3 h". */
export function durationLabel(hours: number): string {
  const m = Math.round(hours * 60)
  const hh = Math.floor(m / 60)
  const mm = m % 60
  if (hh === 0) return `${mm} min`
  return mm === 0 ? `${hh} h` : `${hh} h ${mm} min`
}

/** The spaced-review steps (days): 1, 3, 7, 14, 30, then every 60. */
export const REVIEW_STEPS = [1, 3, 7, 14, 30, 60]

/** WCAG contrast ratio between two sRGB colors (0 to 1 channels). */
export function contrast(a: [number, number, number], b: [number, number, number]): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const L = (c: [number, number, number]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
  const [hi, lo] = [L(a), L(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
