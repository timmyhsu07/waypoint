// Topo drift: the ground as a height field built from data. Pure, so the rules are tested (field.test.ts).
// Coordinates are fractions of the ground (0 to 1); heights are in the page's own unit (GB on the Map).
//   A workspace is a mountain exactly as tall as its number: summits are pinned, and the detail (spurs, gullies,
//   broken flanks) only bends the land around them. Neighbours meet over saddles, never adding height.
//   Open ground is eroded ridged noise, kept low near the data. Basins hold water below the waterline.
// The land's lines are in contour.ts.

/** One thing that shapes the ground: a workspace's memory, an event, an open to do, free time. */
export type Source = {
  id: string
  /** Center, as fractions of the width and height. */
  x: number
  y: number
  /** Height at the center, in field units; a basin's is negative. */
  h: number
  /** Spread, as fractions of the width and height. */
  sx: number
  sy: number
  /** What made it, in plain words: shown when its contour is lit. */
  name: string
  detail: string
  /** peak: a mountain with spurs. knoll: a small cone added on top. box: a flat-topped mesa (an event's hours).
   *  basin: low ground that fills with water. */
  shape?: 'peak' | 'knoll' | 'box' | 'basin'
}

/** A ridge between two sources, sagging to a saddle in the middle. */
export type Link = { a: string; b: string; h: number }

export type Grid = { cols: number; rows: number; z: Float32Array; max: number }

// ---- noise

const SIZE = 256
const GX = new Float32Array(SIZE * SIZE)
const GY = new Float32Array(SIZE * SIZE)
for (let k = 0; k < SIZE * SIZE; k++) {
  let n = (Math.imul(k, 374761393) + 668265263) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  n = Math.imul(n ^ (n >>> 15), 2246822519)
  const a = (((n ^ (n >>> 16)) >>> 0) / 4294967296) * Math.PI * 2
  GX[k] = Math.cos(a)
  GY[k] = Math.sin(a)
}

/** Gradient noise, about -0.7 to 0.7, the same on every load. */
export function noise(x: number, y: number): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const i0 = i & 255
  const i1 = (i + 1) & 255
  const j0 = (j & 255) << 8
  const j1 = ((j + 1) & 255) << 8
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
  const a = GX[j0 + i0] * fx + GY[j0 + i0] * fy
  const b = GX[j0 + i1] * (fx - 1) + GY[j0 + i1] * fy
  const c = GX[j1 + i0] * fx + GY[j1 + i0] * (fy - 1)
  const d = GX[j1 + i1] * (fx - 1) + GY[j1 + i1] * (fy - 1)
  const t = a + (b - a) * u
  return t + (c + (d - c) * u - t) * v
}

/** Ridged: 1 on a crest, falling to about 0 in the valleys. */
const ridged = (x: number, y: number) => 1 - Math.min(1, Math.abs(noise(x, y)) * 2.1)

const smooth = (a: number, b: number, t: number) => {
  const k = t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a)
  return k * k * (3 - 2 * k)
}
/** A maximum with a rounded join, exact when one side is clearly higher. */
function smax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.max(a, b) + h * h * k * 0.25
}

/** Open ground, 0 to about 1: long ridges, each octave fading on the slopes of the one before (erosion). */
export function openGround(X: number, Y: number): number {
  let sum = 0
  let amp = 0.56
  let f = 1.25
  let carry = 1
  for (let o = 0; o < 4; o++) {
    const r = ridged(X * f + o * 17.3, Y * f + o * 9.1)
    sum += r * r * amp * carry
    carry = 0.25 + 0.75 * r
    amp *= 0.47
    f *= 2.07
  }
  return sum
}

/** Bends the land: broad swings, then small ones, in units of the ground's height. */
const warpX = (X: number, Y: number) => noise(X * 1.7 + 11.3, Y * 1.7 + 4.7) * 0.17 + noise(X * 5.3 + 31, Y * 5.3 + 7) * 0.035
const warpY = (X: number, Y: number) => noise(X * 1.7 + 47.9, Y * 1.7 + 23.1) * 0.17 + noise(X * 5.3 + 3, Y * 5.3 + 51) * 0.035

// ---- the field

export type FieldSpec = {
  sources: Source[]
  links?: Link[]
  /** Height of the open ground's ridges, in field units. */
  rough: number
}

/** The part of the land no data changes, kept per size: how it bends, its open ground and its broken detail. */
type Bedrock = { wx: Float32Array; wy: Float32Array; open: Float32Array; wind: Float32Array; broken: Float32Array; crest: Float32Array }
const bedrocks = new Map<string, Bedrock>()
function bedrock(cols: number, rows: number, aspect: number): Bedrock {
  const key = `${cols}x${rows}:${aspect.toFixed(4)}`
  const hit = bedrocks.get(key)
  if (hit) return hit
  // Worked out on every second point and filled in between: its finest detail is many points wide.
  const hc = (cols >> 1) + 2
  const hr = (rows >> 1) + 2
  const h = () => new Float32Array(hc * hr)
  const half: Bedrock = { wx: h(), wy: h(), open: h(), wind: h(), broken: h(), crest: h() }
  for (let j = 0; j < hr; j++) {
    const Y = (j * 2) / (rows - 1)
    for (let i = 0; i < hc; i++) {
      const at = j * hc + i
      const X = ((i * 2) / (cols - 1)) * aspect
      const wx = warpX(X, Y)
      const wy = warpY(X, Y)
      const PX = X + wx
      const PY = Y + wy
      half.wx[at] = wx
      half.wy[at] = wy
      half.open[at] = openGround(PX, PY)
      half.wind[at] = noise(PX * 1.9 + 71, PY * 1.9 + 13) * 1.5
      half.broken[at] = ridged(PX * 7.1 + 5, PY * 7.1) - 0.5
      half.crest[at] = 0.82 + 0.3 * ridged(PX * 5.2, PY * 5.2 + 40)
    }
  }
  const fill = (from: Float32Array) => {
    const out = new Float32Array(cols * rows)
    for (let j = 0; j < rows; j++) {
      const a = (j >> 1) * hc
      const b = a + (j & 1) * hc
      for (let i = 0; i < cols; i++) {
        const p = i >> 1
        const q = p + (i & 1)
        out[j * cols + i] = (from[a + p] + from[a + q] + from[b + p] + from[b + q]) / 4
      }
    }
    return out
  }
  const b: Bedrock = { wx: fill(half.wx), wy: fill(half.wy), open: fill(half.open), wind: fill(half.wind), broken: fill(half.broken), crest: fill(half.crest) }
  bedrocks.set(key, b)
  while (bedrocks.size > 4) bedrocks.delete(bedrocks.keys().next().value as string)
  return b
}

export function buildGrid({ sources, links = [], rough }: FieldSpec, cols: number, rows: number, aspect: number): Grid {
  const z = new Float32Array(cols * rows)
  // Every center is moved by the bend at that place, so its summit stays where the page put it.
  const S = sources
    .filter((s) => s.h !== 0)
    .map((s, i) => {
      const X = s.x * aspect
      const Y = s.y
      const small = s.shape && s.shape !== 'peak' ? 0.35 : 1
      return { ...s, small, cx: X + warpX(X, Y) * small, cy: Y + warpY(X, Y) * small, rx: s.sx * aspect, ry: s.sy, seed: 13.7 * (i + 1) }
    })
  const peaks = S.filter((s) => !s.shape || s.shape === 'peak')
  const rest = S.filter((s) => s.shape && s.shape !== 'peak')
  const L = links.flatMap((l) => {
    const a = peaks.find((p) => p.id === l.a)
    const b = peaks.find((p) => p.id === l.b)
    if (!a || !b || l.h <= 0) return []
    const dx = b.cx - a.cx
    const dy = b.cy - a.cy
    return [{ x: a.cx, y: a.cy, dx, dy, len2: dx * dx + dy * dy || 1, h: l.h }]
  })
  const rock = bedrock(cols, rows, aspect)
  const k = Math.max(rough * 0.5, 1e-6)
  let max = 0
  for (let j = 0; j < rows; j++) {
    const Y = j / (rows - 1)
    for (let i = 0; i < cols; i++) {
      const X = (i / (cols - 1)) * aspect
      const at = j * cols + i
      const wx = rock.wx[at]
      const wy = rock.wy[at]
      const PX = X + wx
      const PY = Y + wy
      const wind = rock.wind[at]
      const broken = rock.broken[at]
      const crest = rock.crest[at]
      let lift = 0
      let near = 0 // how much the data owns this ground, 0 to 1
      for (const s of peaks) {
        const dx = (PX - s.cx) / s.rx
        const dy = (PY - s.cy) / s.ry
        const r2 = dx * dx + dy * dy
        if (r2 > 14) continue
        const r = Math.sqrt(r2)
        // Spurs run down from the summit, bend as they go and fork: crests hold their height, gullies cut in.
        const bend = wind * r * 0.42
        const ux = r > 1e-6 ? (dx - dy * bend) / r : 1
        const uy = r > 1e-6 ? (dy + dx * bend) / r : 0
        const spur = ridged(ux * 1.3 + s.seed, uy * 1.3 + r * 0.34)
        const fork = ridged(ux * 2.6 + s.seed * 2, uy * 2.6 + r * 0.8)
        const cut = (0.5 - spur) * 0.6 * smooth(0, 1.2, r) + (0.5 - fork) * 0.4 * smooth(0.6, 1.8, r)
        const q = r * (1 + cut)
        if (q > 3.9) continue
        // Nothing ends in a step: a far flank fades out.
        const fade = r2 > 8 ? (14 - r2) / 6 : 1
        const e = Math.exp(-0.95 * q * Math.sqrt(Math.sqrt(q))) * fade
        lift = smax(lift, s.h * (e + broken * 0.42 * e * (1 - e)), s.h * 0.09)
        const own = (Math.max(0, 1 / (1 + 0.16 * q * q + 0.03 * q * q * q * q) - 0.1) / 0.9) * fade
        if (own > near) near = own
      }
      for (const l of L) {
        const t = Math.max(0, Math.min(1, ((PX - l.x) * l.dx + (PY - l.y) * l.dy) / l.len2))
        const ex = PX - l.x - l.dx * t
        const ey = PY - l.y - l.dy * t
        const d2 = ex * ex + ey * ey
        if (d2 > 0.09) continue
        const sag = 0.55 + 0.45 * Math.abs(2 * t - 1)
        lift = smax(lift, l.h * sag * ((Math.exp(-Math.sqrt(d2) * 9.5) - 0.058) / 0.942) * crest, l.h * 0.12)
      }
      const base = rough * rock.open[at] * (1 - 0.82 * near)
      let mesa = 0
      let dip = 0
      for (const s of rest) {
        const dx = (X + wx * s.small - s.cx) / s.rx
        const dy = (Y + wy * s.small - s.cy) / s.ry
        if (s.shape === 'knoll') {
          const r2 = dx * dx + dy * dy
          if (r2 < 9) lift += s.h * Math.exp(-1.15 * Math.pow(r2, 0.62)) * (r2 > 6 ? (9 - r2) / 3 : 1)
        } else if (s.shape === 'basin') {
          const r2 = dx * dx * dx * dx + dy * dy * dy * dy
          if (r2 < 12) dip += s.h * Math.exp(-0.7 * r2)
        } else {
          // A mesa: flat on top, cliffs broken by gullies, then a long apron.
          const ox = Math.max(0, Math.abs(dx) - 0.78) * s.rx
          const oy = Math.max(0, Math.abs(dy) - 0.5) * s.ry
          let out = Math.sqrt(ox * ox + oy * oy)
          if (out > 0) out *= 1 + (0.5 - ridged(X * 4.3 + s.seed, Y * 4.3)) * 1.1
          const e = 0.62 * Math.exp(-Math.pow(out / 0.085, 2)) + 0.38 * Math.exp(-out / 0.2)
          mesa = smax(mesa, s.h * e, s.h * 0.08)
          if (e > near) near = e
        }
      }
      const v = smax(Math.max(lift, mesa), mesa > 0 ? base * (1 - near) : base, k) + dip * (1 - near)
      z[at] = v
      if (v > max) max = v
    }
  }
  return { cols, rows, z, max }
}

/** The land part way between two states (a window waking, a to do settling). */
export function blend(a: Grid, b: Grid, t: number): Grid {
  const z = new Float32Array(b.z.length)
  let max = 0
  for (let i = 0; i < z.length; i++) {
    const v = a.z[i] + (b.z[i] - a.z[i]) * t
    z[i] = v
    if (v > max) max = v
  }
  return { cols: b.cols, rows: b.rows, z, max }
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

/** What a place belongs to: the nearest source in its own spread; null on open ground. */
export function dominant(sources: Source[], x: number, y: number): Source | null {
  let best: Source | null = null
  let bestR = 1
  for (const s of sources) {
    if (s.h === 0) continue
    const reach = s.shape === 'knoll' ? 1.6 : s.shape === 'box' || s.shape === 'basin' ? 1.1 : 2
    const r = Math.hypot((x - s.x) / (s.sx * reach), (y - s.y) / (s.sy * reach)) * (s.shape === 'knoll' ? 0.5 : 1)
    if (r < bestR) {
      best = s
      bestR = r
    }
  }
  return best
}

/** A stable key for the sources, so the field is rebuilt only when the data changes. */
export function sourcesKey(sources: Source[]): string {
  return sources.map((s) => `${s.id}:${s.x.toFixed(3)},${s.y.toFixed(3)},${s.h.toFixed(3)},${s.sx.toFixed(3)},${s.sy.toFixed(3)}`).join('|')
}
