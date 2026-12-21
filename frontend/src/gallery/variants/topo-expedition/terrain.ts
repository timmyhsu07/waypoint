// Topo expedition: the land as a height field where height is load (hours of open to dos and today's events),
// traced into contour paths by marching squares. Pure, so it is tested and cached by the hills' key.

export const WORLD = { w: 2400, h: 1600 }
/** Hours of load per contour line; every 5th line is an index line with a label. */
export const INTERVAL = 0.25
const CELL = 12

export type Hill = { x: number; y: number; amp: number; sigma: number }
export type Flat = { x: number; y: number; r: number }
export type Field = { hills: Hill[]; flats: Flat[] }

function hash(ix: number, iy: number): number {
  let h = (ix * 374761393 + iy * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function valueNoise(x: number, y: number, scale: number): number {
  const fx = x / scale
  const fy = y / scale
  const ix = Math.floor(fx)
  const iy = Math.floor(fy)
  const tx = fx - ix
  const ty = fy - iy
  const sx = tx * tx * (3 - 2 * tx)
  const sy = ty * ty * (3 - 2 * ty)
  const a = hash(ix, iy)
  const b = hash(ix + 1, iy)
  const c = hash(ix, iy + 1)
  const d = hash(ix + 1, iy + 1)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** Load in hours at a point: the hills only (what the altimeter reads), flattened at camp. */
export function loadAt(f: Field, x: number, y: number): number {
  let h = 0
  for (const k of f.hills) {
    const dx = x - k.x
    const dy = y - k.y
    h += k.amp * Math.exp(-(dx * dx + dy * dy) / (2 * k.sigma * k.sigma))
  }
  return h * flatWeight(f, x, y)
}

function flatWeight(f: Field, x: number, y: number): number {
  let w = 1
  for (const p of f.flats) w *= smooth(p.r * 0.55, p.r, Math.hypot(x - p.x, y - p.y))
  return w
}

/** What the contours trace: the load plus a low rolling ground, so free land still has a few wide lines. */
export function groundAt(f: Field, x: number, y: number): number {
  const n = 0.62 * valueNoise(x, y, 340) + 0.38 * valueNoise(x + 911, y + 377, 140)
  return loadAt(f, x, y) + (0.15 + 0.7 * n) * (0.35 + 0.65 * flatWeight(f, x, y))
}

export type Contours = {
  /** One path per level, lowest first. */
  levels: { level: number; index: boolean; d: string }[]
  labels: { x: number; y: number; angle: number; text: string }[]
  /** Survey crosses every 200 units. */
  grid: string
}

const r1 = (n: number) => Math.round(n * 10) / 10

export function fmtHours(h: number): string {
  return `${Number(h.toFixed(2))} h`
}

/** Marching squares over the ground; `keepOut` are places the elevation labels stay away from. */
export function traceContours(f: Field, keepOut: { x: number; y: number }[] = []): Contours {
  const cols = Math.ceil(WORLD.w / CELL) + 1
  const rows = Math.ceil(WORLD.h / CELL) + 1
  const v = new Float32Array(cols * rows)
  let max = 0
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const z = groundAt(f, i * CELL, j * CELL)
      v[j * cols + i] = z
      if (z > max) max = z
    }
  const top = Math.floor(max / INTERVAL)
  const segs: string[][] = Array.from({ length: top + 1 }, () => [])
  const mids: { x: number; y: number; angle: number }[][] = Array.from({ length: top + 1 }, () => [])
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = v[j * cols + i]
      const b = v[j * cols + i + 1]
      const c = v[(j + 1) * cols + i + 1]
      const d = v[(j + 1) * cols + i]
      const lo = Math.min(a, b, c, d)
      const hi = Math.max(a, b, c, d)
      const x0 = i * CELL
      const y0 = j * CELL
      for (let k = Math.max(1, Math.ceil(lo / INTERVAL)); k * INTERVAL <= hi && k <= top; k++) {
        const L = k * INTERVAL
        const pts: [number, number][] = []
        const edge = (p: number, q: number, px: number, py: number, qx: number, qy: number) => {
          if ((p < L) !== (q < L)) {
            const t = (L - p) / (q - p)
            pts.push([px + (qx - px) * t, py + (qy - py) * t])
          }
        }
        edge(a, b, x0, y0, x0 + CELL, y0)
        edge(b, c, x0 + CELL, y0, x0 + CELL, y0 + CELL)
        edge(c, d, x0 + CELL, y0 + CELL, x0, y0 + CELL)
        edge(d, a, x0, y0 + CELL, x0, y0)
        for (let s = 0; s + 1 < pts.length; s += 2) {
          const [p, q] = [pts[s], pts[s + 1]]
          segs[k].push(`M${r1(p[0])} ${r1(p[1])}L${r1(q[0])} ${r1(q[1])}`)
          if (k % 5 === 0) {
            let angle = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI
            if (angle > 90) angle -= 180
            if (angle < -90) angle += 180
            mids[k].push({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, angle })
          }
        }
      }
    }
  const labels: Contours['labels'] = []
  const far = (x: number, y: number, list: { x: number; y: number }[], r: number) => list.every((o) => Math.hypot(o.x - x, o.y - y) > r)
  for (let k = 5; k <= top; k += 5) {
    const list = mids[k]
    const stride = Math.max(1, Math.floor(list.length / 40))
    let n = 0
    for (let s = Math.floor(stride / 2); s < list.length && n < 2; s += stride) {
      const m = list[s]
      if (m.x < 120 || m.y < 120 || m.x > WORLD.w - 120 || m.y > WORLD.h - 120) continue
      if (!far(m.x, m.y, keepOut, 170) || !far(m.x, m.y, labels, 380)) continue
      labels.push({ ...m, text: fmtHours(k * INTERVAL) })
      n++
    }
  }
  const grid: string[] = []
  for (let x = 200; x < WORLD.w; x += 200) for (let y = 200; y < WORLD.h; y += 200) grid.push(`M${x - 6} ${y}h12M${x} ${y - 6}v12`)
  return {
    levels: segs.map((s, k) => ({ level: k * INTERVAL, index: k % 5 === 0, d: s.join('') })).filter((l) => l.d),
    labels,
    grid: grid.join(''),
  }
}

/** A stable key for the cache: the hills rounded to a quarter hour. */
export function fieldKey(f: Field): string {
  return f.hills.map((h) => `${h.x},${h.y},${Math.round(h.amp * 4)}`).join(';')
}
