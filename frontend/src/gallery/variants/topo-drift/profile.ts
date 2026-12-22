// Topo drift: a profile, the land cut along a line. It passes exactly through its marks (a day's hours, a
// pattern's share, a day's tokens); between them it is broken ground, never higher than its neighbours. Pure.

import { noise } from './field'

export type Mark = { x: number; y: number }

/** The ridge as points, x and y from 0 to 1. */
export function ridgeLine(marks: Mark[], seed = 0, samples = 260, rough = 0.16): Mark[] {
  const m = [...marks].sort((a, b) => a.x - b.x)
  if (m.length < 2) return m
  const out: Mark[] = []
  const xs = new Set<number>(m.map((k) => k.x))
  for (let i = 0; i <= samples; i++) xs.add(m[0].x + ((m[m.length - 1].x - m[0].x) * i) / samples)
  let k = 0
  for (const x of [...xs].sort((a, b) => a - b)) {
    while (k < m.length - 2 && x > m[k + 1].x) k++
    const a = m[k]
    const b = m[k + 1]
    const t = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x)
    const s = t * t * (3 - 2 * t)
    const y = a.y + (b.y - a.y) * s
    // Broken ground fades out at the marks, so every mark is read true.
    const free = Math.min(1, 4 * t * (1 - t))
    const n = noise(x * 46 + seed, seed * 1.7) + 0.5 * noise(x * 118 + seed, 3 + seed)
    const cut = free * rough * (0.35 + Math.abs(n)) * Math.max(a.y, b.y) * 0.9
    out.push({ x, y: Math.max(0, y - cut * (0.4 + 0.6 * Math.min(1, y * 3))) })
  }
  return out
}

/** SVG paths in a box: the ridge, the ground under it, and strata that follow it down. */
export function profilePaths(marks: Mark[], w: number, h: number, opts: { seed?: number; top?: number; strata?: number; samples?: number; rough?: number } = {}) {
  const { seed = 0, top = 6, strata = 6, samples, rough } = opts
  const pts = ridgeLine(marks, seed, samples, rough)
  const X = (p: Mark) => (p.x * w).toFixed(1)
  const Y = (y: number) => (h - y * (h - top)).toFixed(1)
  const path = (f: (p: Mark, i: number) => number) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p)} ${Y(f(p, i))}`).join('')
  const line = path((p) => p.y)
  const layers = Array.from({ length: strata }, (_, i) => {
    const k = (i + 1) / (strata + 1)
    // Each layer lies lower and calmer than the one above it.
    return path((p, j) => {
      const near = pts.slice(Math.max(0, j - 3 * (i + 1)), j + 3 * (i + 1) + 1)
      const calm = near.reduce((n, q) => n + q.y, 0) / near.length
      return Math.min(p.y, calm) * (1 - k) * (0.94 + 0.12 * noise(p.x * 9 + i * 3.1, seed + i))
    })
  })
  const first = pts[0]
  const last = pts[pts.length - 1]
  return { line, layers, fill: `${line}L${X(last)} ${h}L${X(first)} ${h}Z`, y: (v: number) => h - v * (h - top) }
}
