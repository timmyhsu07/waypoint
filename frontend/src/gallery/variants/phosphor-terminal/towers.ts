// Towers of the night city, seen from the street (0.19): the Workspaces page draws one for every window. Only the height
// and the light carry data: memory, and whether the window is open. The app picks the kind of tower, so all of an app's
// windows look alike; its bands, pods, masts and lit panes are scenery and never move between two draws.

import type { AppKind } from './city'
import { noise } from './cityDetail'
import { path, project, type Camera, type P2, type Prism } from './iso'
import { walls, type Wall } from './neon'

type Skin = 'glass' | 'plain' | 'light' | 'grill' | 'shop' | 'fins'
/** A part in the tower's own cells: centered on 0, `y` toward the viewer, `x` toward the side that shows. */
type Part = { x: number; y: number; w: number; d: number; z0: number; z1: number; skin: Skin; tops?: [number, number]; sides?: number }

const part = (x: number, y: number, w: number, d: number, z0: number, z1: number, skin: Skin, more?: Partial<Part>): Part => ({ x, y, w, d, z0, z1, skin, ...more })

/** The parts of a tower `z` high on a foot `w` wide, in the order they are painted: what stands in front comes later. */
export function parts(app: AppKind, w: number, z: number): Part[] {
  const foot = Math.min(13, z * 0.16)
  const small = z < 46
  const base = part(0, 0, w, w, 0, foot, 'shop')
  // Too low for a tower: one block on its foot.
  if (z < 26) return [base, part(0, 0, w * 0.86, w * 0.86, foot, z, 'glass')]
  /** A lit box hanging off the front or the side. */
  const pod = (side: boolean, at: number, along: number, high: number) =>
    side ? part(w * 0.5, w * along, w * 0.2, w * 0.4, z * at, z * at + high, 'light') : part(w * along, w * 0.5, w * 0.42, w * 0.18, z * at, z * at + high, 'light')
  switch (app) {
    case 'browser':
      return [
        base,
        part(0, 0, w * 0.88, w * 0.88, foot, z * 0.52, 'glass'),
        ...(small ? [] : [pod(true, 0.3, 0.12, z * 0.07)]),
        part(0, 0, w * 0.96, w * 0.96, z * 0.52, z * 0.52 + 3, 'light'),
        part(0, 0, w * 0.7, w * 0.7, z * 0.52 + 3, z * 0.84, 'glass'),
        part(0, 0, w * 0.78, w * 0.78, z * 0.84, z * 0.84 + 3, 'plain'),
        part(0, 0, w * 0.48, w * 0.48, z * 0.84 + 3, z, 'grill'),
      ]
    case 'code':
      return [
        base,
        part(-w * 0.22, -w * 0.08, w * 0.42, w * 0.7, foot, z * 0.74, 'fins'),
        part(-w * 0.22, -w * 0.08, w * 0.3, w * 0.5, z * 0.74, z * 0.8, 'plain'),
        ...(small ? [] : [part(0, w * 0.05, w * 0.3, w * 0.3, z * 0.5, z * 0.56, 'light')]),
        part(w * 0.22, w * 0.04, w * 0.46, w * 0.78, foot, z * 0.93, 'glass'),
        ...(small ? [] : [pod(true, 0.62, 0.05, z * 0.06)]),
        part(w * 0.22, w * 0.04, w * 0.34, w * 0.56, z * 0.93, z, 'grill'),
      ]
    case 'notes':
      return [
        base,
        part(-w * 0.06, 0, w * 0.76, w * 0.62, foot, z, 'fins', { tops: [z * 0.86, z] }),
        part(w * 0.34, w * 0.1, w * 0.3, w * 0.72, foot, z * 0.58, 'glass'),
        ...(small ? [] : [part(w * 0.34, w * 0.1, w * 0.34, w * 0.78, z * 0.58, z * 0.58 + 3, 'light')]),
      ]
    case 'chat':
      return [
        base,
        part(0, 0, w * 0.86, 0, foot, z * 0.4, 'glass', { sides: 10 }),
        part(0, 0, w * 1.02, 0, z * 0.4, z * 0.4 + 4, 'light', { sides: 10 }),
        part(0, 0, w * 0.8, 0, z * 0.4 + 4, z * 0.8, 'glass', { sides: 10 }),
        part(0, 0, w * 0.98, 0, z * 0.8, z * 0.8 + 4, 'light', { sides: 10 }),
        part(0, 0, w * 0.6, 0, z * 0.8 + 4, z, 'plain', { sides: 10 }),
      ]
    default:
      return [
        base,
        part(0, 0, w * 0.86, w * 0.86, foot, z * 0.8, 'glass'),
        ...(small ? [] : [part(w * 0.44, -w * 0.05, w * 0.18, w * 0.5, z * 0.22, z * 0.48, 'plain'), pod(false, 0.56, 0.14, z * 0.08), pod(true, 0.62, 0.1, z * 0.05)]),
        part(0, 0, w * 0.92, w * 0.92, z * 0.8, z * 0.8 + 3, 'plain'),
        part(-w * 0.1, -w * 0.05, w * 0.56, w * 0.56, z * 0.8 + 3, z, 'grill'),
      ]
  }
}

export type Shade = 'front' | 'side' | 'roof'
export type Drawn = { faces: { d: string; shade: Shade }[]; lit: boolean; lines: string; warm: string; cool: string; hot: string; glow: string }
export type Tower = {
  parts: Drawn[]
  /** The lines of the roof: masts, a dish, a crane. */
  masts: string
  lamps: P2[]
  /** A lit seam up the tower and the ring near its top. */
  seam: string
  emblem: string
  /** For the sign (neon.ts): the tall part it hangs on, and the part that ends the roof. */
  shaft: Prism
  crown: Prism
  top: P2
  foot: P2
}

const FLOOR = 5.2
const PANE = 0.27

/** `at`: the tower's middle on the ground. `turn`: how far it is turned, so two of its walls show. */
export function tower(c: Camera, app: AppKind, seed: number, at: P2, w: number, z: number, turn: number, open: boolean): Tower {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  const put = (x: number, y: number): P2 => [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos]
  const prism = (p: Part): Prism => {
    if (p.sides)
      return { base: Array.from({ length: p.sides }, (_, i) => put((p.w / 2) * Math.cos((i / p.sides!) * Math.PI * 2), (p.w / 2) * Math.sin((i / p.sides!) * Math.PI * 2))), z0: p.z0, z1: p.z1 }
    const [a, b] = [p.w / 2, p.d / 2]
    const base = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => put(p.x + x, p.y + y))
    return { base, z0: p.z0, z1: p.z1, tops: p.tops && [p.tops[0], p.tops[1], p.tops[1], p.tops[0]] }
  }
  const all = parts(app, w, z)
  const drawn = all.map((p, i): Drawn => {
    const s = prism(p)
    const out: Drawn = { faces: [], lit: p.skin === 'light', lines: '', warm: '', cool: '', hot: '', glow: '' }
    // The widest wall is the front; nearer walls are painted later.
    walls(c, s).forEach((f, k) => {
      const quad = (t0: number, t1: number, z0: number, z1: number) => path([on(c, f, t0, z0), on(c, f, t1, z0), on(c, f, t1, z1), on(c, f, t0, z1)])
      out.faces.push({ d: path([on(c, f, 0, s.z0), on(c, f, 1, s.z0), on(c, f, 1, f.zb), on(c, f, 0, f.za)]), shade: k === 0 || (p.sides && k < 3) ? 'front' : 'side' })
      dress(out, p.skin, f, s.z0, quad, (t0, t1, z0, z1) => path([on(c, f, t0, z0), on(c, f, t1, z1)], false), seed * 13 + i * 5 + k, open)
    })
    out.faces.push({ d: path(s.base.map(([x, y], j) => project(c, x, y, s.tops?.[j] ?? s.z1))), shade: 'roof' })
    return out
  })
  const tall = all.filter((p) => p.skin === 'glass' || p.skin === 'fins').sort((a, b) => b.z1 - b.z0 - (a.z1 - a.z0))[0]
  const last = all.reduce((m, p) => (p.z1 >= m.z1 ? p : m))
  const shaft = prism(tall)
  const f = walls(c, shaft)
  const side = f[1] ?? f[0]
  const roof = (x: number, y: number, up = 0) => project(c, ...put(last.x + last.w * x, last.y + (last.d || last.w) * y), last.z1 + up)
  const mast = (x: number, y: number, up: number) => ({ d: path([roof(x, y), roof(x, y, up)], false), tip: roof(x, y, up) })
  const high = Math.min(24, z * 0.16)
  const list = z < 24 ? [] : app === 'chat' ? [mast(0, 0, high * 1.2)] : app === 'notes' ? [mast(0.36, 0, high * 0.8)] : [mast(-0.3, 0.1, high), mast(0.2, -0.2, high * 0.62), mast(0.34, 0.3, high * 0.36)]
  let masts = list.map((m) => m.d).join('')
  if (z > 60 && app === 'other') {
    // A crane at work on the roof: no tower here is ever finished.
    const [p, q, r, e] = [roof(0.2, -0.3), roof(0.2, -0.3, high * 1.5), roof(-1.1, -0.3, high * 1.35), roof(0.75, -0.3, high * 1.42)]
    masts += path([p, q], false) + path([r, q, e], false) + path([r, [r[0], r[1] + high * 0.7]], false)
  }
  if (z > 60 && app === 'chat') {
    const [x, y] = roof(0, 0, 3)
    masts += `M${n1(x - 13)} ${n1(y - 9)}Q${n1(x - 4)} ${n1(y + 2)} ${n1(x + 4)} ${n1(y - 5)}Z`
  }
  const ringAt = tall.z1 - Math.min(16, (tall.z1 - tall.z0) * 0.2)
  const r = Math.min(9, (side.len * c.scale) / 3.4)
  const round = (k: number, sides = 20) => path(Array.from({ length: sides }, (_, i): P2 => {
    const a = (i / sides) * Math.PI * 2
    return on(c, side, 0.5 + (Math.cos(a) * r * k) / (side.len * c.scale), ringAt + Math.sin(a) * r * k)
  }))
  const seamAt = 0.93
  return {
    parts: drawn,
    masts,
    lamps: list.map((m) => m.tip),
    seam: z < 40 || tall.sides ? '' : path([on(c, side, seamAt, tall.z0 + 3), on(c, side, seamAt, Math.min(side.za, side.zb) - 3)], false),
    emblem: z < 74 || tall.sides ? '' : round(1) + round(0.42, { browser: 20, code: 4, notes: 3, chat: 20, other: 6 }[app]),
    shaft,
    crown: prism(last),
    top: project(c, at[0], at[1], z),
    foot: project(c, at[0], at[1]),
  }
}

const n1 = (v: number) => Math.round(v * 10) / 10
/** A point on a wall: `t` 0 to 1 along it, `z` up. */
const on = (c: Camera, f: Wall, t: number, z: number): P2 => project(c, f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t, z)

type Quad = (t0: number, t1: number, z0: number, z1: number) => string
function dress(out: Drawn, skin: Skin, f: Wall, z0: number, quad: Quad, line: Quad, seed: number, open: boolean) {
  const top = Math.min(f.za, f.zb)
  const h = top - z0
  if (h < 3) return
  const cols = Math.max(2, Math.round(f.len / PANE))
  if (skin === 'light') {
    // A band of light: the whole wall, cut by its frames.
    if (open) out.glow += quad(0.03, 0.97, z0 + h * 0.2, top - h * 0.16)
    for (let k = 1; k < cols; k += 2) out.lines += line(k / cols, k / cols, z0, top)
    return
  }
  if (skin === 'plain') {
    if (h > 14) for (let z = z0 + 5; z < top - 3; z += 6) out.lines += line(0.14, 0.86, z, z)
    return
  }
  if (skin === 'grill') {
    // Scaffolding: posts and crossed braces, with a few lamps left on.
    const n = Math.max(2, Math.round(cols / 2))
    for (let k = 1; k < n; k++) out.lines += line(k / n, k / n, z0, top)
    for (let z = z0; z + 4 < top; z += 8) for (let k = 0; k < n; k++) out.lines += line(k / n, (k + 1) / n, k % 2 ? z : Math.min(top, z + 8), k % 2 ? Math.min(top, z + 8) : z)
    if (open) out.hot += quad(0.2, 0.36, top - 4.5, top - 2)
    return
  }
  if (skin === 'shop') {
    // The street floor: an awning over shutters and one lit door.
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
  const rows = Math.floor((h - 2) / FLOOR)
  const every = skin === 'fins' ? 2 : 1
  // Floors, and heavier plates every few of them.
  for (let r = 1; r <= rows; r++) if (skin === 'glass' ? r % 6 === 0 : r % 9 === 0) out.lines += line(0, 1, z0 + r * FLOOR, z0 + r * FLOOR) + line(0, 1, z0 + r * FLOOR + 1.6, z0 + r * FLOOR + 1.6)
  if (skin === 'fins') for (let k = 1; k < cols; k += 1) out.lines += line(k / cols, k / cols, z0, top)
  for (let r = 0; r < rows; r++) {
    // Now and then a whole floor works late, and some floors are dark.
    const late = noise(seed + r, 71)
    const share = open ? (late > 0.9 ? 0.86 : late < 0.24 ? 0.05 : 0.4) : 0.035
    if (r % 6 === 5 && skin === 'glass') continue
    for (let k = 0; k < cols; k += every) {
      if (noise(seed * 3 + k * 7, r * 5 + seed) > share) continue
      const d = quad((k + 0.18) / cols, (k + 0.84) / cols, z0 + r * FLOOR + 1.4, z0 + r * FLOOR + 4.3)
      const tone = noise(seed + k * 3, r + 11)
      if (late > 0.9) out.cool += d
      else if (tone < 0.66) out.warm += d
      else if (tone < 0.9) out.cool += d
      else out.hot += d
    }
  }
}

export type Backdrop = { far: string; near: string; panes: string; edges: string[]; beam: { x: number; w: number; y: number } | null }
/** Two rows of dim towers behind the street, `w` wide, standing at `foot` and at most `high`. Scenery, so it carries no data. */
export function backdrop(w: number, foot: number, high: number, seed: number): Backdrop {
  const out: Backdrop = { far: '', near: '', panes: '', edges: ['', '', ''], beam: null }
  const row = (k: number, wide: [number, number], tall: [number, number]) => {
    let d = ''
    for (let x = -10, i = 0; x < w; i++) {
      const bw = Math.round(wide[0] + noise(i, seed + k) * (wide[1] - wide[0]))
      const bh = high * (tall[0] + noise(i + 3, seed + k + 9) ** 1.6 * (tall[1] - tall[0]))
      const y = foot - bh
      const cut = Math.min(bw * 0.32, 11)
      const roll = noise(i, seed + k + 21)
      // A stepped roof, a chamfered one, or a mast.
      d += roll < 0.35 ? `M${x} ${n1(foot)}V${n1(y + cut * 1.4)}H${n1(x + cut)}V${n1(y)}H${n1(x + bw - cut)}V${n1(y + cut)}H${x + bw}V${n1(foot)}Z` : roll < 0.7 ? `M${x} ${n1(foot)}V${n1(y + cut)}L${n1(x + cut)} ${n1(y)}H${x + bw}V${n1(foot)}Z` : `M${x} ${n1(foot)}V${n1(y)}H${n1(x + bw / 2)}v${-Math.round(6 + roll * 9)}v${Math.round(6 + roll * 9)}H${x + bw}V${n1(foot)}Z`
      if (k > 1) {
        for (let py = y + cut + 5; py < foot - 8; py += 7) for (let px = x + 4; px < x + bw - 5; px += 6) if (noise(px + i, py) < 0.13) out.panes += `M${n1(px)} ${n1(py)}h2.600v2.600h-2.600z`
        if (roll > 0.82) out.edges[i % 3] += `M${x + 2} ${n1(y + cut + 3)}V${n1(foot - 5)}`
        if (roll > 0.4 && roll < 0.5) out.edges[i % 3] += [0, 1, 2, 3].map((n) => `M${n1(x + bw * 0.35)} ${n1(y + cut + 7 + n * 8)}h${n1(bw * 0.3)}v5h${n1(-bw * 0.3)}z`).join('')
      }
      x += bw + (k > 1 ? Math.round(noise(i, seed + 50) * 26) : 0)
    }
    return d
  }
  out.far = row(1, [18, 44], [0.35, 0.92])
  out.near = row(2, [24, 56], [0.16, 0.6])
  // One beam of light over the roofs, as an ad would throw it.
  if (w > 420) out.beam = { x: Math.round(w * (0.3 + noise(seed, 4) * 0.4)), w: 26, y: foot - high }
  return out
}
