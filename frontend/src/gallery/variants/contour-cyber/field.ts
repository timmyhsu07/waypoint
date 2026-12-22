// Contour-cyber (copied from Contour): the landscape as numbers. A heightfield on a grid whose unit is gigabytes of live memory: five
// summits (one per workspace, as tall as its live windows' memory, as broad as its total memory) around a lake
// in the middle (Today), on gentle foothills that never reach the first index line. Seeded noise, so every
// preview draws the same place. Pure: the canvas only draws what this returns.

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** Smooth value noise in [0, 1). */
export function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  let fx = x - x0
  let fy = y - y0
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const a = hash2(x0, y0, seed)
  const b = hash2(x0 + 1, y0, seed)
  const c = hash2(x0, y0 + 1, seed)
  const d = hash2(x0 + 1, y0 + 1, seed)
  const top = a + (b - a) * fx
  return top + (c + (d - c) * fx - top) * fy
}

/** Fractal noise in [0, 1). */
export function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0
  let norm = 0
  let amp = 1
  let f = 1
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(x * f, y * f, seed + o * 31)
    norm += amp
    amp *= 0.5
    f *= 2.03
  }
  return sum / norm
}

/** A summit in map space: x and y are 0 to 1 across the map box, r a share of its shorter side, h in GB. */
export type Summit = { x: number; y: number; r: number; h: number; seed: number }
/** The lake: center and radii as shares of the box's width and height. */
export type Lake = { x: number; y: number; rx: number; ry: number }

export type FieldSpec = {
  /** Size of the map box in CSS pixels. */
  w: number
  h: number
  /** Grid spacing in CSS pixels. */
  cell: number
  summits: Summit[]
  lake: Lake | null
}

export type Field = {
  cols: number
  rows: number
  cell: number
  /** Height in GB at each grid point, row by row; below 0 is water. */
  values: Float32Array
  /** Which summit shapes each point most (its index), or 255 for open ground and water. */
  owner: Uint8Array
  max: number
  min: number
}

/** Foothills: 0.02 to about 0.17 GB, so the plain carries a ring or two at the finest interval and none at 0.25. */
const HILLS = 0.15
const LAKE_DEPTH = 0.32

/** The ground before summits and the lake, at a point given in pixels (s is the box's shorter side). */
export function groundAt(px: number, py: number, s: number): number {
  const n = fbm(px / (s * 0.22), py / (s * 0.22), 7, 4)
  return 0.02 + HILLS * smoothstep(0.32, 0.78, n)
}

/** One summit's share of the height at a pixel: a warped dome made of a main peak and two shoulders. */
export function summitAt(sm: Summit, px: number, py: number, w: number, h: number): number {
  const s = Math.min(w, h)
  const R = sm.r * s
  if (R <= 0 || sm.h <= 0) return 0
  const cx = sm.x * w
  const cy = sm.y * h
  // Far from the massif nothing is left of it (the skirt is under 0.1% of its height at 2.4 radii).
  if ((px - cx) ** 2 + (py - cy) ** 2 > 5.76 * R * R) return 0
  // Warp the point a little so outlines read as land, not circles.
  const wx = (valueNoise(px / (R * 0.9), py / (R * 0.9), sm.seed) - 0.5) * R * 0.55
  const wy = (valueNoise(px / (R * 0.9), py / (R * 0.9), sm.seed + 101) - 0.5) * R * 0.55
  const x = px + wx
  const y = py + wy
  let best = 0
  for (let k = 0; k < 3; k++) {
    const a = hash2(sm.seed, k, 5) * Math.PI * 2
    const off = k === 0 ? 0 : 0.42 + hash2(sm.seed, k, 6) * 0.2
    const kx = cx + Math.cos(a) * off * R
    const ky = cy + Math.sin(a) * off * R
    const kr = k === 0 ? R * 0.62 : R * (0.36 + hash2(sm.seed, k, 7) * 0.12)
    const kh = k === 0 ? 1 : 0.5 + hash2(sm.seed, k, 8) * 0.18
    const d2 = ((x - kx) ** 2 + (y - ky) ** 2) / (kr * kr)
    best = Math.max(best, kh * Math.exp(-d2 * 1.15))
  }
  // The skirt: a broad, low base under the peaks, so the whole massif reads as one place.
  const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (R * R)
  const skirt = 0.35 * Math.exp(-d2 * 1.6)
  return sm.h * Math.max(best, skirt)
}

/** How far below the water line the lake pulls a point (0 outside it). */
export function lakeAt(lake: Lake, px: number, py: number, w: number, h: number, s: number): number {
  const dx = (px - lake.x * w) / (lake.rx * w)
  const dy = (py - lake.y * h) / (lake.ry * h)
  // A wobbly shore: the radius changes a little with the angle.
  const ang = Math.atan2(dy, dx)
  const wob = 1 + 0.07 * Math.sin(ang * 3 + 0.6) + 0.05 * Math.sin(ang * 5 + 2.1) + 0.04 * (valueNoise(px / (s * 0.12), py / (s * 0.12), 19) - 0.5)
  const d = Math.sqrt(dx * dx + dy * dy) / wob
  return LAKE_DEPTH * (1 - smoothstep(0.55, 1.05, d))
}

export function gridSize(w: number, h: number, cell: number): { cols: number; rows: number } {
  return { cols: Math.max(2, Math.ceil(w / cell) + 1), rows: Math.max(2, Math.ceil(h / cell) + 1) }
}

/** The ground alone (foothills, no summits, no lake), cached by the caller per size: it is the slow part. */
export function buildGround(w: number, h: number, cell: number): Float32Array {
  const { cols, rows } = gridSize(w, h, cell)
  const s = Math.min(w, h)
  const out = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out[j * cols + i] = groundAt(i * cell, j * cell, s)
  return out
}

/**
 * The parts of the field that don't change when a summit rises or falls: each summit's shape at a height of
 * 1 GB, and the lake's dip. Cached by the caller per size and layout; heights only scale the shapes.
 */
export type FieldParts = { cols: number; rows: number; cell: number; shapes: Float32Array[]; dip: Float32Array | null }

export function buildParts(w: number, h: number, cell: number, summits: Summit[], lake: Lake | null): FieldParts {
  const { cols, rows } = gridSize(w, h, cell)
  const s = Math.min(w, h)
  const shapes = summits.map((sm) => {
    const out = new Float32Array(cols * rows)
    const unit = { ...sm, h: 1 }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out[j * cols + i] = summitAt(unit, i * cell, j * cell, w, h)
    return out
  })
  let dip: Float32Array | null = null
  if (lake) {
    dip = new Float32Array(cols * rows)
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) dip[j * cols + i] = lakeAt(lake, i * cell, j * cell, w, h, s)
  }
  return { cols, rows, cell, shapes, dip }
}

/** Ground, plus each summit at its height (the tallest share wins where they meet), minus the lake. */
export function combine(parts: FieldParts, ground: Float32Array, heights: number[]): Field {
  const { cols, rows, cell, shapes, dip } = parts
  const n = cols * rows
  const values = new Float32Array(n)
  const owner = new Uint8Array(n).fill(255)
  let max = -Infinity
  let min = Infinity
  for (let k = 0; k < n; k++) {
    let top = 0
    let who = 255
    for (let m = 0; m < shapes.length; m++) {
      const add = shapes[m][k] * (heights[m] > 0 ? heights[m] : 0)
      if (add > top) {
        top = add
        who = m
      }
    }
    let v = ground[k] + top
    if (top < 0.03) who = 255
    if (dip && dip[k] > 0) {
      v -= dip[k]
      if (v < 0) who = 255
    }
    values[k] = v
    owner[k] = who
    if (v > max) max = v
    if (v < min) min = v
  }
  return { cols, rows, cell, values, owner, max, min }
}

/** The whole field in one go (tests and one-off use; the map caches the parts instead). */
export function buildField(spec: FieldSpec, ground?: Float32Array): Field {
  const { w, h, cell, summits, lake } = spec
  const { cols, rows } = gridSize(w, h, cell)
  const base = ground && ground.length === cols * rows ? ground : buildGround(w, h, cell)
  return combine(buildParts(w, h, cell, summits, lake), base, summits.map((sm) => sm.h))
}

/** The height at a pixel, read from the grid (bilinear). */
export function sampleField(f: Field, px: number, py: number): number {
  const gx = Math.max(0, Math.min(f.cols - 1.001, px / f.cell))
  const gy = Math.max(0, Math.min(f.rows - 1.001, py / f.cell))
  const i = Math.floor(gx)
  const j = Math.floor(gy)
  const tx = gx - i
  const ty = gy - j
  const a = f.values[j * f.cols + i]
  const b = f.values[j * f.cols + i + 1]
  const c = f.values[(j + 1) * f.cols + i]
  const d = f.values[(j + 1) * f.cols + i + 1]
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
}
