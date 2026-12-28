// Draws a building's modules (designs.ts) as lines, from any side: which walls show, what stands in front of what, and the
// floors, panes and lamps on them. The scenery never moves between two draws of the same building.

import type { AppKind } from './city'
import { noise } from './cityDetail'
import { raise, type Look, type Mod, type Plan, type Skin } from './designs'
import { path, project, type Camera, type P2, type Prism } from './iso'
import { inside, type Alive, type Room } from './Life'
import { signFor, signText, type Sign } from './neon'

export type Site = { look: Look; seed: number; at: P2; w: number; d: number; turn: number }
export type Drawn = { front: string; side: string; roof: string; lit: boolean; lines: string; warm: string; cool: string; hot: string; glow: string }
export type Tower = {
  parts: Drawn[]
  masts: string
  lamps: P2[]
  /** A lit seam up the building and a mark near its top, on a flat wall if it has one. */
  seam: string
  emblem: string
  /** Rooms whose light comes and goes (Life.tsx), drawn apart from the others. */
  rooms: string
  alive: Pick<Alive, 'rooms' | 'bands' | 'lamp'>
  /** Every wall and roof, for what stands behind it. */
  walls: P2[][]
  top: P2
  foot: P2
}

const FLOOR = 5.2
const PANE = 0.27
const n1 = (v: number) => Math.round(v * 10) / 10

const frame = (s: Site) => {
  const [sin, cos] = [Math.sin(s.turn), Math.cos(s.turn)]
  return (x: number, y: number): P2 => [s.at[0] + x * cos - y * sin, s.at[1] + x * sin + y * cos]
}
export const planOf = (c: Camera, s: Site, z: number): Plan => raise(s.look, s.w, s.d, z, s.w * c.scale, s.seed)

/** A module's foot, corner by corner, `k` times as wide. */
function ring(m: Mod, k = 1): P2[] {
  const [sin, cos] = [Math.sin(m.turn), Math.cos(m.turn)]
  const at = (x: number, y: number): P2 => [m.x + (x * cos - y * sin) * k, m.y + (x * sin + y * cos) * k]
  if (m.n === 4) return [at(-m.w / 2, -m.d / 2), at(m.w / 2, -m.d / 2), at(m.w / 2, m.d / 2), at(-m.w / 2, m.d / 2)]
  return Array.from({ length: m.n }, (_, i) => at((m.w / 2) * Math.cos((i / m.n) * Math.PI * 2), (m.w / 2) * Math.sin((i / m.n) * Math.PI * 2)))
}
type Bounds = { x0: number; x1: number; y0: number; y1: number }
const bounds = (m: Mod): Bounds => {
  const [sin, cos] = [Math.abs(Math.sin(m.turn)), Math.abs(Math.cos(m.turn))]
  const [hx, hy] = m.n === 4 ? [(cos * m.w + sin * m.d) / 2, (sin * m.w + cos * m.d) / 2] : [m.w / 2, m.w / 2]
  return { x0: m.x - hx, x1: m.x + hx, y0: m.y - hy, y1: m.y + hy }
}

/** The modules in the order they are painted. `gx`, `gy`: how much nearer the viewer a step along x or y brings one. */
export function order(mods: Mod[], gx: number, gy: number): Mod[] {
  const box = mods.map(bounds)
  const near = mods.map((m) => m.x * gx + m.y * gy)
  const e = 0.001
  /** Below 0: i is painted before j. */
  const cmp = (i: number, j: number) => {
    const [a, b, p, q] = [mods[i], mods[j], box[i], box[j]]
    if (a.z1 <= b.z0 + 0.01) return -1
    if (b.z1 <= a.z0 + 0.01) return 1
    const x = p.x1 <= q.x0 + e ? -gx : q.x1 <= p.x0 + e ? gx : 0
    const y = p.y1 <= q.y0 + e ? -gy : q.y1 <= p.y0 + e ? gy : 0
    if (x && y && x * y < 0) return near[i] - near[j]
    return x || y ? x + y : near[i] - near[j]
  }
  const left = mods.map((_, i) => i)
  const out: Mod[] = []
  while (left.length) {
    let k = left.findIndex((i) => left.every((j) => i === j || cmp(i, j) <= 0))
    if (k < 0) k = 0
    out.push(mods[left.splice(k, 1)[0]])
  }
  return out
}

/** `rough`: walls only, for the frames of a turn or a rise. */
export function tower(c: Camera, s: Site, z: number, open: boolean, rough = false): Tower {
  const put = frame(s)
  const plan = planOf(c, s, z)
  const { mods } = plan
  const all = order(mods, Math.sin(c.theta + s.turn), Math.cos(c.theta + s.turn))
  /** What may change its light, and the module it is on. */
  const rooms: (Room & { i: number })[] = []
  const bands: { q: P2[]; i: number }[] = []
  const outline: { q: P2[]; i: number }[] = []
  const parts = all.map((m, i): Drawn => {
    const out: Drawn = { front: '', side: '', roof: '', lit: m.skin === 'light' || m.skin === 'led', lines: '', warm: '', cool: '', hot: '', glow: '' }
    const foot = ring(m).map(([x, y]) => put(x, y))
    const head = m.top === 1 ? foot : ring(m, m.top).map(([x, y]) => put(x, y))
    const zt = foot.map((_, j) => (m.slant && (j === 0 || j === 3) ? m.z1 - m.slant : m.z1))
    let k = 0
    foot.forEach((_, a0) => {
      const b0 = (a0 + 1) % foot.length
      const q = [project(c, ...foot[a0], m.z0), project(c, ...foot[b0], m.z0), project(c, ...head[b0], zt[b0]), project(c, ...head[a0], zt[a0])]
      const area = q.reduce((n, p, j) => n + p[0] * q[(j + 1) % 4][1] - q[(j + 1) % 4][0] * p[1], 0)
      if (area <= 0.5) return
      // Left to right on screen.
      const [a, b] = q[0][0] > q[1][0] ? [b0, a0] : [a0, b0]
      const [nx, ny] = [foot[b0][1] - foot[a0][1], foot[a0][0] - foot[b0][0]]
      // Lit from the left: what looks right is in shade.
      const right = (nx * Math.cos(c.theta) - ny * Math.sin(c.theta)) / Math.hypot(nx, ny)
      out[right > 0.3 ? 'side' : 'front'] += path(q)
      outline.push({ q, i })
      if (rough) return
      const on = (t: number, up: number): P2 => {
        const v = m.top === 1 ? 0 : (up - m.z0) / (m.z1 - m.z0)
        const at = (u: 0 | 1) => foot[a][u] + (foot[b][u] - foot[a][u]) * t + (v ? (head[a][u] + (head[b][u] - head[a][u]) * t - foot[a][u] - (foot[b][u] - foot[a][u]) * t) * v : 0)
        return project(c, at(0), at(1), up)
      }
      const len = Math.hypot(foot[b][0] - foot[a][0], foot[b][1] - foot[a][1])
      const quad = (t0: number, t1: number, u0: number, u1: number): P2[] => [on(t0, u0), on(t1, u0), on(t1, u1), on(t0, u1)]
      if (open && m.skin === 'light' && m.z1 - m.z0 > 1.8) bands.push({ q: quad(0.02, 0.98, m.z0 + 0.3, Math.min(zt[a], zt[b]) - 0.3), i })
      dress(out, m.skin, len, m.z0, Math.min(zt[a], zt[b]), quad, (t0, t1, u0, u1) => path([on(t0, u0), on(t1, u1)], false), s.seed * 13 + i * 5 + k++, open, (q, tone) => rooms.push({ q, tone, i }))
    })
    const roof = head.map(([x, y], j) => project(c, x, y, zt[j]))
    outline.push({ q: roof, i })
    out.roof = path(roof)
    return out
  })
  const last = mods.reduce((m, p) => (p.z1 >= m.z1 ? p : m))
  const hidden = (q: P2[], i: number) => outline.some((w) => w.i > i && q.some((p) => inside(p, w.q)))
  const free = rough ? [] : rooms.filter((x) => !hidden(x.q, x.i))
  const out: Tower = { parts, masts: '', lamps: [], seam: '', emblem: '', rooms: free.map((x) => path(x.q)).join(''), alive: { rooms: free, bands: rough ? [] : bands.filter((x) => !hidden(x.q, x.i)).map((x) => x.q), lamp: null }, walls: outline.map((w) => w.q), top: project(c, ...s.at, z), foot: project(c, ...s.at) }
  if (rough) return out
  const roof = (x: number, y: number, up = 0) => project(c, ...put(last.x + last.w * last.top * x, last.y + last.d * last.top * y), last.z1 + up)
  const high = Math.min(24, z * 0.17)
  const mast = (x: number, y: number, up: number) => ((out.masts += path([roof(x, y), roof(x, y, up)], false)), out.lamps.push(roof(x, y, up)))
  if (plan.masts === 'spire') {
    mast(0, 0, high * 1.25)
    const [x, y] = roof(0, 0, high * 0.6)
    out.masts += `M${n1(x - 3.5)} ${n1(y)}h7M${n1(x - 2.2)} ${n1(y - 4)}h4.400`
  } else if (plan.masts !== 'none') {
    mast(-0.3, 0.1, high)
    if (noise(s.seed, 5) > 0.3) mast(0.2, -0.2, high * 0.6)
  }
  if (plan.masts === 'crane' && z > 50) {
    // A crane at work on the roof: this one is never finished.
    const [q, p, e, r] = [roof(0.2, -0.3), roof(0.2, -0.3, high * 1.5), roof(-1.1, -0.3, high * 1.35), roof(0.75, -0.3, high * 1.42)]
    out.masts += path([q, p], false) + path([e, p, r], false) + path([e, [e[0], e[1] + high * 0.7]], false)
  }
  out.alive.lamp = out.lamps[0] ?? null
  // The seam and the mark need a flat, upright wall that nothing covers: the tallest one toward the right.
  const flat = mods.filter((m) => m.n === 4 && m.top === 1 && !m.turn && !m.slant && ['glass', 'fins', 'cells'].includes(m.skin) && m.z1 - m.z0 > 15).sort((a, b) => b.x - a.x || b.z1 - a.z1)[0]
  if (flat && z > 60) {
    const wall = signWall(c, put, bounds(flat), flat.z0, flat.z1)
    if (wall) {
      const r = Math.min(8, (wall.len * c.scale) / 3.6, (flat.z1 - flat.z0) / 3)
      const at = (t: number, up: number) => project(c, wall.a[0] + (wall.b[0] - wall.a[0]) * t, wall.a[1] + (wall.b[1] - wall.a[1]) * t, up)
      const shape = (k: number, sides: number) => path(Array.from({ length: sides }, (_, i): P2 => {
        const a = (i / sides) * Math.PI * 2 + 0.5
        return at(0.5 + (Math.cos(a) * r * k) / (wall.len * c.scale), (flat.z0 + flat.z1) / 2 + Math.sin(a) * r * k)
      }))
      const sides = [18, 4, 3, 6, 18][s.seed % 5]
      if (r > 3.4 && noise(s.seed, 8) > 0.35) out.emblem = shape(1, sides) + shape(0.45, [18, 4, 3, 6, 4][s.seed % 5])
      out.seam = path([at(0.93, flat.z0 + 3), at(0.93, flat.z1 - 3)], false)
    }
  }
  return out
}

/** The right-hand wall of a box in the building's cells. */
function signWall(c: Camera, put: (x: number, y: number) => P2, b: Bounds, z0: number, z1: number) {
  const base = [put(b.x0, b.y0), put(b.x1, b.y0), put(b.x1, b.y1), put(b.x0, b.y1)]
  const seen = base.flatMap((from, i) => {
    const to = base[(i + 1) % 4]
    if ((to[1] - from[1]) * Math.sin(c.theta) - (to[0] - from[0]) * Math.cos(c.theta) <= 0.001) return []
    const flip = project(c, ...from)[0] > project(c, ...to)[0]
    const [p, q] = flip ? [to, from] : [from, to]
    return [{ a: p, b: q, z0, z1, len: Math.hypot(q[0] - p[0], q[1] - p[1]), x: project(c, ...p)[0] + project(c, ...q)[0], px: Math.abs(project(c, ...p)[0] - project(c, ...q)[0]) }]
  })
  return seen.filter((w) => w.px > 9).sort((m, n) => n.x - m.x)[0]
}

/** The app's name on its building: running down it where it is high enough, on its wall, or over the roof. */
export function signOn(c: Camera, s: Site, z: number, key: string, index: number, app: AppKind, name: string, open: boolean): Sign | null {
  if (z < 14) return null
  const put = frame(s)
  const { mods, body } = planOf(c, s, z)
  const word = signText(name)
  const tall = word.length * 7.4 + 14
  const down = body[1] - body[0] >= tall
  const across = down && s.w * c.scale > 50 && noise(s.seed, 14) < 0.34
  // A sign hangs clear of every module it passes, so nothing cuts through it.
  const [lo, hi] = down ? [across ? body[1] - 22 : body[1] - tall - 6, body[1]] : [z, z]
  const near = down ? mods.filter((m) => m.z1 > lo && m.z0 < hi).map(bounds) : [{ x0: -s.w * 0.4, x1: s.w * 0.4, y0: -s.d * 0.4, y1: s.d * 0.4 }]
  const b = near.reduce((m, q) => ({ x0: Math.min(m.x0, q.x0), x1: Math.max(m.x1, q.x1), y0: Math.min(m.y0, q.y0), y1: Math.max(m.y1, q.y1) }))
  const solid: Prism = { base: [put(b.x0, b.y0), put(b.x1, b.y0), put(b.x1, b.y1), put(b.x0, b.y1)], z0: down ? Math.min(body[0], lo) : 0, z1: hi }
  return signFor(c, { key, kind: 'window', app, index, at: s.at, solids: [solid], live: open, closed: false, urgent: false }, name, down ? (across ? 'wall' : 'blade') : 'roof')
}

type Quad = (t0: number, t1: number, z0: number, z1: number) => string
/** `room`: takes a lit window whose light may change. */
function dress(out: Drawn, skin: Skin, len: number, z0: number, top: number, corners: (t0: number, t1: number, z0: number, z1: number) => P2[], line: Quad, seed: number, open: boolean, room: (q: P2[], tone: Room['tone']) => void) {
  const quad: Quad = (...a) => path(corners(...a))
  const h = top - z0
  if (h < 2) return
  const cols = Math.max(len < 0.3 ? 1 : 2, Math.round(len / PANE))
  if (skin === 'light') {
    // A band of light: the whole wall, cut by its frames.
    if (open) out.glow += quad(0.02, 0.98, z0 + h * 0.15, top - h * 0.12)
    if (h > 5) for (let k = 1; k < cols; k += 2) out.lines += line(k / cols, k / cols, z0, top)
    return
  }
  if (skin === 'led') {
    // A picture wall: bars of light of every length, like an ad nobody can read.
    if (len < 0.4) return
    for (let z = z0 + 2; z + 2 < top; z += 3.6) {
      const t = 0.05 + noise(seed, z) * 0.35
      const d = quad(t, Math.min(0.95, t + 0.2 + noise(z, seed) * 0.5), z, z + 2)
      if (!open) out.lines += d
      else if (noise(seed + z, 3) < 0.55) out.glow += d
      else out.cool += d
    }
    return
  }
  if (h < 4) return
  if (skin === 'plain') {
    if (h > 13) for (let z = z0 + 5; z < top - 3; z += 7) out.lines += line(0.12, 0.88, z, z)
    return
  }
  if (skin === 'grill') {
    // Scaffolding: posts and crossed braces, with a few lamps left on.
    const n = Math.max(2, Math.round(cols / 2))
    for (let k = 1; k < n; k++) out.lines += line(k / n, k / n, z0, top)
    for (let z = z0; z + 4 < top; z += 8) for (let k = 0; k < n; k++) out.lines += line(k / n, (k + 1) / n, k % 2 ? z : Math.min(top, z + 8), k % 2 ? Math.min(top, z + 8) : z)
    if (open && h > 6) out.hot += quad(0.2, 0.36, top - 4.5, top - 2)
    return
  }
  if (skin === 'shop') {
    // The street floor: an awning over shutters and a lit door or two.
    out.lines += line(0, 1, z0 + h * 0.72, z0 + h * 0.72)
    const n = Math.max(3, Math.round(cols / 2))
    for (let k = 0; k < n; k++) {
      const d = quad((k + 0.14) / n, (k + 0.86) / n, z0 + 0.6, z0 + h * 0.62)
      const roll = noise(seed, k + 3)
      if (open && roll < 0.34) out.warm += d
      else if (open && roll < 0.5) out.cool += d
      else out.lines += d
    }
    return
  }
  if (skin === 'cells') {
    // Rooms with one big round-cornered window each.
    const [n, rows] = [Math.max(1, Math.round(cols / 2)), Math.max(1, Math.floor(h / 9))]
    const each = h / rows
    for (let r = 0; r < rows; r++) {
      if (r) out.lines += line(0, 1, z0 + r * each, z0 + r * each)
      for (let k = 0; k < n; k++) {
        const spot = [(k + 0.2) / n, (k + 0.8) / n, z0 + (r + 0.24) * each, z0 + (r + 0.76) * each] as const
        const d = quad(...spot)
        const roll = noise(seed + k * 5, r + 2)
        if (open && roll < 0.16) room(corners(...spot), roll < 0.11 ? 'warm' : 'cool')
        else if (open && roll < 0.42) out.warm += d
        else if (open && roll < 0.62) out.cool += d
        else out.lines += d
      }
    }
    return
  }
  const rows = Math.floor((h - 1) / FLOOR)
  if (skin === 'fins') for (let k = 1; k < cols; k += 1) out.lines += line(k / cols, k / cols, z0, top)
  else for (let r = 5; r <= rows; r += 6) out.lines += line(0, 1, z0 + r * FLOOR, z0 + r * FLOOR)
  for (let r = 0; r < rows; r++) {
    // Now and then a whole floor works late, and some floors are dark.
    const late = noise(seed + r, 71)
    const share = open ? (late > 0.9 ? 0.86 : late < 0.2 ? 0.05 : 0.42) : 0.035
    for (let k = 0; k < cols; k += skin === 'fins' ? 2 : 1) {
      if (noise(seed * 3 + k * 7, r * 5 + seed) > share) continue
      const spot = [(k + 0.18) / cols, (k + 0.84) / cols, z0 + r * FLOOR + 1.3, z0 + r * FLOOR + 4.2] as const
      const d = quad(...spot)
      const tone = noise(seed + k * 3, r + 11)
      if (open && late <= 0.9 && noise(seed + k, r * 3 + 5) < 0.3) room(corners(...spot), tone < 0.7 ? 'warm' : 'cool')
      else if (late > 0.9) out.cool += d
      else if (tone < 0.66) out.warm += d
      else if (tone < 0.9) out.cool += d
      else out.hot += d
    }
  }
}

/** Everything one building adds to the living city: its own changing lights, and its sign as a target for a flicker. */
export function aliveOf(key: string, t: Tower, sign: Sign | null): Alive {
  return { key, ...t.alive, sign: sign && { q: sign.quad, at: sign.glow, size: sign.size }, tone: sign?.tone ?? 0 }
}

/** Only the walls and roofs, in the order they are painted, for a canvas (Sprawl.tsx). */
export function facesOf(c: Camera, s: Site, mods: Mod[]): { front: P2[][]; side: P2[][]; roof: P2[]; light: boolean }[] {
  const put = frame(s)
  return order(mods, Math.sin(c.theta + s.turn), Math.cos(c.theta + s.turn)).map((m) => {
    const foot = ring(m).map(([x, y]) => put(x, y))
    const head = m.top === 1 ? foot : ring(m, m.top).map(([x, y]) => put(x, y))
    const zt = foot.map((_, j) => (m.slant && (j === 0 || j === 3) ? m.z1 - m.slant : m.z1))
    const out = { front: [] as P2[][], side: [] as P2[][], roof: head.map(([x, y], j) => project(c, x, y, zt[j])), light: m.skin === 'light' }
    foot.forEach((_, i) => {
      const j = (i + 1) % foot.length
      const q = [project(c, ...foot[i], m.z0), project(c, ...foot[j], m.z0), project(c, ...head[j], zt[j]), project(c, ...head[i], zt[i])]
      if (q.reduce((n, p, k) => n + p[0] * q[(k + 1) % 4][1] - q[(k + 1) % 4][0] * p[1], 0) > 0.5) out[q[0][1] > q[1][1] ? 'side' : 'front'].push(q)
    })
    return out
  })
}

const kept = new WeakMap<Camera, Map<string, Tower>>()
/** The same drawing for the building itself and for the lights over it. */
export function built(c: Camera, id: string, s: Site, z: number, open: boolean, rough = false): Tower {
  let of = kept.get(c)
  if (!of) kept.set(c, (of = new Map()))
  const key = [id, s.look.design, s.look.copy, s.at, s.w, s.d, s.turn, z, open, rough].join()
  let t = of.get(key)
  if (!t) {
    // A rise makes many heights that are never seen again.
    if (of.size > 400) of.clear()
    of.set(key, (t = tower(c, s, z, open, rough)))
  }
  return t
}
