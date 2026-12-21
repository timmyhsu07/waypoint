// Topo drift: the ground as a height field built from data, and its contour lines (marching squares).
// Pure, so the rules are tested (field.test.ts). Coordinates are fractions of the ground (0 to 1).

/** One thing that raises the ground: a workspace's memory, an event, an open to do. */
export type Source = {
  id: string
  /** Center, as fractions of the width and height. */
  x: number
  y: number
  /** Height at the center, in field units (one contour step is `step`). */
  h: number
  /** Spread, as fractions of the width and height. */
  sx: number
  sy: number
  /** What made it, in plain words: shown when its contour is lit. */
  name: string
  detail: string
  /** Box sources are flat-topped (an event's span of hours); bumps are round. */
  shape?: 'bump' | 'box'
}

export type Grid = { cols: number; rows: number; z: Float32Array; max: number }
export type Segments = Float32Array // x1 y1 x2 y2, in grid units
export type Contours = { step: number; levels: { level: number; index: boolean; segs: Segments }[] }

/** A smooth edge for flat-topped sources: 1 inside, falling to 0 over `soft` outside. */
function boxFall(d: number, half: number, soft: number): number {
  const out = Math.abs(d) - half
  if (out <= 0) return 1
  const t = out / soft
  return Math.exp(-t * t)
}

export function contribution(s: Source, x: number, y: number): number {
  if (s.h === 0) return 0
  if (s.shape === 'box') return s.h * boxFall(x - s.x, s.sx * 0.8, 0.03) * boxFall(y - s.y, s.sy * 0.7, s.sy * 1.1)
  const dx = (x - s.x) / s.sx
  const dy = (y - s.y) / s.sy
  return s.h * Math.exp(-(dx * dx + dy * dy) / 2)
}

/** Low ground texture so lines exist everywhere: fixed value noise, the same on every load. */
function hash(i: number, j: number): number {
  let n = (i * 374761393 + j * 668265263) | 0
  n = (n ^ (n >>> 13)) * 1274126177
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}
function noise(x: number, y: number): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash(i, j)
  const b = hash(i + 1, j)
  const c = hash(i, j + 1)
  const d = hash(i + 1, j + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** The ground's own relief, in field units (about 1.5 steps tall), at a fraction of the ground. */
export function ground(x: number, y: number, aspect: number, rough: number): number {
  const X = x * 3.2 * aspect
  const Y = y * 3.2
  return rough * (noise(X, Y) * 0.65 + noise(X * 2.1 + 7, Y * 2.1 + 3) * 0.35)
}

/** Bends where the data lands by a little noise, so rises and ridges read as land, not shapes. */
export function warp(x: number, y: number, aspect: number): [number, number] {
  const X = x * 5 * aspect
  const Y = y * 5
  return [x + (noise(X + 17, Y + 5) - 0.5) * 0.03, y + (noise(X + 3, Y + 29) - 0.5) * 0.09]
}

export function heightAt(sources: Source[], x: number, y: number, aspect: number, rough: number): number {
  const [wx, wy] = warp(x, y, aspect)
  let lift = 0
  for (const s of sources) lift += contribution(s, wx, wy)
  // Raised ground is smooth: the relief fades under data, so plateau tops stay flat.
  return lift + ground(x, y, aspect, rough) / (1 + lift * 24)
}

export function buildGrid(sources: Source[], cols: number, rows: number, rough: number): Grid {
  const z = new Float32Array(cols * rows)
  const aspect = cols / rows
  let max = 0
  for (let j = 0; j < rows; j++) {
    const y = j / (rows - 1)
    for (let i = 0; i < cols; i++) {
      const v = heightAt(sources, i / (cols - 1), y, aspect, rough)
      z[j * cols + i] = v
      if (v > max) max = v
    }
  }
  return { cols, rows, z, max }
}

/** Bilinear height at a fraction of the ground, from the grid. */
export function sample(g: Grid, x: number, y: number): number {
  const fx = Math.max(0, Math.min(g.cols - 1.001, x * (g.cols - 1)))
  const fy = Math.max(0, Math.min(g.rows - 1.001, y * (g.rows - 1)))
  const i = Math.floor(fx)
  const j = Math.floor(fy)
  const u = fx - i
  const v = fy - j
  const k = j * g.cols + i
  const a = g.z[k]
  const b = g.z[k + 1]
  const c = g.z[k + g.cols]
  const d = g.z[k + g.cols + 1]
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** The contour level just under a height (levels are whole multiples of `step`). */
export function levelOf(z: number, step: number): number {
  return Math.max(1, Math.floor(z / step))
}

/** Marching squares for one level: line segments in grid units. */
export function isoline(g: Grid, level: number): Segments {
  const out: number[] = []
  const { cols, rows, z } = g
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i
      const a = z[k] // top left
      const b = z[k + 1] // top right
      const c = z[k + cols + 1] // bottom right
      const d = z[k + cols] // bottom left
      const code = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (c >= level ? 2 : 0) | (d >= level ? 1 : 0)
      if (code === 0 || code === 15) continue
      const t = (p: number, q: number) => (level - p) / (q - p)
      const top = [i + t(a, b), j]
      const right = [i + 1, j + t(b, c)]
      const bottom = [i + t(d, c), j + 1]
      const left = [i, j + t(a, d)]
      const seg = (p: number[], q: number[]) => out.push(p[0], p[1], q[0], q[1])
      switch (code) {
        case 1: case 14: seg(left, bottom); break
        case 2: case 13: seg(bottom, right); break
        case 3: case 12: seg(left, right); break
        case 4: case 11: seg(top, right); break
        case 6: case 9: seg(top, bottom); break
        case 7: case 8: seg(left, top); break
        case 5: seg(left, top); seg(bottom, right); break
        case 10: seg(top, right); seg(left, bottom); break
      }
    }
  }
  return Float32Array.from(out)
}

export function contours(g: Grid, step: number): Contours {
  const levels: Contours['levels'] = []
  for (let n = 1; n * step < g.max; n++) levels.push({ level: n, index: n % 5 === 0, segs: isoline(g, n * step) })
  return { step, levels }
}

/** What raised the ground most at a point; null on open ground. */
export function dominant(sources: Source[], x: number, y: number, step: number): Source | null {
  let best: Source | null = null
  let bestV = step * 0.6
  for (const s of sources) {
    const v = contribution(s, x, y)
    if (v > bestV) {
      best = s
      bestV = v
    }
  }
  return best
}

/** A stable key for the sources, so the field is rebuilt only when the data changes. */
export function sourcesKey(sources: Source[]): string {
  return sources.map((s) => `${s.id}:${s.x.toFixed(3)},${s.y.toFixed(3)},${s.h.toFixed(3)},${s.sx.toFixed(3)},${s.sy.toFixed(3)}`).join('|')
}
