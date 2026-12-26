// The city's finer drawing (0.15). What carries data: parked cars are a workspace's saved tabs, its street lamps are lit
// while one of its windows is open, lit panes are open windows, and the train has gone as far around Today as the day
// has, 8 AM to 10 PM. The streets, the roofs and the skyline beyond the blocks are scenery.

import type { Ws } from '../../kit/hub'
import { HALF, place, plotAt, type Building } from './city'
import { box, path, project, ring, type Camera, type P2, type Prism } from './iso'

/** A steady 0 to 1 from two numbers, so scenery never moves between draws. */
export function noise(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Parked cars, one per saved tab, along the plot's outer curb. The box's page lists the rest. */
export const CARS = 14
export function cars(ws: Ws, index: number): Prism[] {
  const p = plotAt(index)
  const along = p.outer === 'n' || p.outer === 's' ? p.w : p.h
  const n = Math.min(CARS, ws.tabs.length)
  const step = Math.min(0.85, (along - 0.6) / Math.max(1, n))
  return Array.from({ length: n }, (_, i) => {
    const r = place(p, 0.4 + i * step, 0.08, Math.min(0.56, step * 0.7), 0.27)
    return box(r.x, r.y, r.w, r.h, 0, 4)
  })
}

/** Lamp posts on a plot's corners and every few cells of its sides. */
export function lamps(index: number): P2[] {
  const p = plotAt(index)
  const at: P2[] = []
  const side = (n: number) => Math.max(1, Math.round(n / 3.4))
  for (let i = 0; i <= side(p.w); i++) for (const y of [p.y + 0.12, p.y + p.h - 0.12]) at.push([p.x + 0.12 + ((p.w - 0.24) * i) / side(p.w), y])
  for (let i = 1; i < side(p.h); i++) for (const x of [p.x + 0.12, p.x + p.w - 0.12]) at.push([x, p.y + (p.h * i) / side(p.h)])
  return at
}

/** What stands on a roof, by the kind of app; nothing on a low or closed one. */
export function roof(b: Building): { units: Prism[]; mast: { at: P2; z0: number; z1: number } | null } {
  const top = b.solids.reduce((a, s) => (s.z1 > a.z1 ? s : a))
  const none = { units: [], mast: null }
  if (b.kind === 'todo' || b.closed || top.z1 < 24) return none
  const [x0, y0] = top.base.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1])])
  const [x1, y1] = top.base.reduce((a, q) => [Math.max(a[0], q[0]), Math.max(a[1], q[1])])
  const w = x1 - x0
  const h = y1 - y0
  const z = top.z1
  const unit = (fx: number, fy: number, fw: number, fh: number, up: number) => box(x0 + w * fx, y0 + h * fy, w * fw, h * fh, z, z + up)
  switch (b.app) {
    case 'browser':
      return { units: [], mast: { at: [(x0 + x1) / 2, (y0 + y1) / 2], z0: z, z1: z + 20 } }
    case 'code':
      return { units: [unit(0.14, 0.14, 0.3, 0.3, 5), unit(0.56, 0.5, 0.3, 0.34, 8)], mast: null }
    case 'notes':
      return none
    case 'chat':
      return { units: [{ base: ring((x0 + x1) / 2, (y0 + y1) / 2, Math.min(w, h) * 0.3, 8), z0: z, z1: z + 4 }], mast: null }
    default:
      return { units: [unit(0.2, 0.22, 0.34, 0.34, 6)], mast: null }
  }
}

/** Some panes of an open window's building, lit. */
export function panes(c: Camera, p: Prism, seed: number): string {
  let d = ''
  const n = p.base.length
  if (n > 4) return d
  for (let i = 0; i < n; i++) {
    const [ax, ay] = p.base[i]
    const [bx, by] = p.base[(i + 1) % n]
    if ((by - ay) * Math.sin(c.theta) - (bx - ax) * Math.cos(c.theta) <= 0.001) continue
    const cols = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) * 2.2))
    const rows = Math.floor((Math.min(p.tops?.[i] ?? p.z1, p.tops?.[(i + 1) % n] ?? p.z1) - p.z0) / 7)
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        if (noise(seed + i * 17 + k, r * 5 + seed) > 0.27) continue
        const at = (t: number, z: number) => project(c, ax + (bx - ax) * t, ay + (by - ay) * t, p.z0 + z)
        d += path([at((k + 0.16) / cols, r * 7 + 1.6), at((k + 0.84) / cols, r * 7 + 1.6), at((k + 0.84) / cols, r * 7 + 5.6), at((k + 0.16) / cols, r * 7 + 5.6)])
      }
    }
  }
  return d
}

/** The four streets: a dashed middle, and stripes where they cross. */
const STREETS = [-3.5, 3.5]
export function streets(c: Camera): { middle: string; stripes: string } {
  let middle = ''
  let stripes = ''
  for (const s of STREETS) {
    middle += path([project(c, s, -HALF), project(c, s, HALF)], false) + path([project(c, -HALF, s), project(c, HALF, s)], false)
    for (const o of STREETS) {
      for (const side of [-1, 1]) {
        for (let k = -2; k <= 2; k++) {
          const a = o + side * 0.62
          stripes += path([project(c, s + k * 0.17, a), project(c, s + k * 0.17, a + side * 0.4)], false)
          stripes += path([project(c, a, s + k * 0.17), project(c, a + side * 0.4, s + k * 0.17)], false)
        }
      }
    }
  }
  return { middle, stripes }
}

/** The square Today stands on: two rings and the walks between them. */
export function plaza(c: Camera): string {
  const circle = (r: number) => path(ring(0, 0, r, 40).map(([x, y]) => project(c, x, y, 9)))
  const walks = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2
    return path([project(c, 2.05 * Math.cos(a), 2.05 * Math.sin(a), 9), project(c, 2.6 * Math.cos(a), 2.6 * Math.sin(a), 9)], false)
  })
  return circle(2.05) + circle(2.6) + walks.join('')
}

// ---- the line around Today
const R = 3.5
export const LOOP = R * 8
const DECK = 17
/** Where the line is after `s` cells, and which way it runs. It starts at the corner nearest the first block. */
export function onLoop(s: number): { at: P2; dir: P2 } {
  const t = ((s % LOOP) + LOOP) % LOOP
  const side = Math.min(3, Math.floor(t / (2 * R)))
  const u = t - side * 2 * R - R
  return ([
    { at: [u, -R], dir: [1, 0] },
    { at: [R, u], dir: [0, 1] },
    { at: [-u, R], dir: [-1, 0] },
    { at: [-R, -u], dir: [0, -1] },
  ] as { at: P2; dir: P2 }[])[side]
}
const across = ([x, y]: P2, [dx, dy]: P2, w: number): P2 => [x - dy * w, y + dx * w]

/** The deck in short pieces, so buildings can stand in front of some and behind others. */
export const PIECES = 16
export function track(c: Camera, i: number): { at: P2; deck: string; post: string } {
  const len = LOOP / PIECES
  const a = onLoop(i * len + 0.001)
  const b: P2 = [a.at[0] + a.dir[0] * len, a.at[1] + a.dir[1] * len]
  const edge = (p: P2, w: number, z = DECK) => {
    const q = across(p, a.dir, w)
    return project(c, q[0], q[1], z)
  }
  const m: P2 = [(a.at[0] + b[0]) / 2, (a.at[1] + b[1]) / 2]
  return {
    at: m,
    deck: path([edge(a.at, 0.2), edge(b, 0.2), edge(b, -0.2), edge(a.at, -0.2)]),
    post: path([project(c, m[0], m[1]), project(c, m[0], m[1], DECK - 1)], false),
  }
}

/** Three cars whose nose is `day` of the way around, 0 at 8 AM and 1 at 10 PM. */
export function train(day: number): { at: P2; solid: Prism }[] {
  return [0, 1, 2].map((k) => {
    // The last car leaves the start as the day does, so a train never hangs over the end of the line.
    const s = 0.5 + (2 - k) * 0.98 + Math.max(0, Math.min(1, day)) * (LOOP - 2.96)
    const { at, dir } = onLoop(s)
    const w = dir[0] ? 0.86 : 0.34
    const h = dir[0] ? 0.34 : 0.86
    return { at, solid: box(at[0] - w / 2, at[1] - h / 2, w, h, DECK, DECK + 7) }
  })
}

/** Low blocks beyond the city, thinning out. `more`: the plots outside the first blocks are in use, so leave them room. */
export function skyline(more: boolean): Prism[] {
  const out: Prism[] = []
  const pitch = 2.7
  for (let i = -7; i <= 7; i++) {
    for (let j = -7; j <= 7; j++) {
      const x = i * pitch
      const y = j * pitch
      const far = Math.max(Math.abs(x), Math.abs(y))
      if (far < HALF + 2 || (more && (x > HALF || y > HALF))) continue
      if (noise(i, j) < 0.3 + (far - HALF) * 0.035) continue
      const w = 1 + noise(i + 40, j) * 0.9
      const h = 1 + noise(i, j + 40) * 0.9
      const z = 6 + noise(i + 9, j + 5) ** 2 * 34
      out.push(box(x - w / 2, y - h / 2, w, h, 0, z))
      if (z > 24) out.push(box(x - w / 4, y - h / 4, w / 2, h / 2, z, z + 7))
    }
  }
  return out
}
