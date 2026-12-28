// The city at night (0.15): a neon sign on every window's building, lit while that window is open, and the light it all
// throws. A sign says which app it is; its color only tells neighbors apart. The rest is weather.

import type { AppKind, Building } from './city'
import { noise } from './cityDetail'
import { depth, path, project, type Camera, type P2, type Prism } from './iso'

/** An app's name as it fits a sign: "Google Chrome" is CHROME, "Visual Studio Code" is CODE. */
export function signText(app: string): string {
  const words = app.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/)
  const own = words.filter((w) => !/^(google|microsoft|visual|studio|adobe|apple|vs|the)$/i.test(w))
  return (own[0] ?? words[0] ?? '').toUpperCase().slice(0, 10)
}

export type SignKind = 'roof' | 'blade' | 'wall'
/** A sloped roof holds no sign, and a low building no tall one. */
export function signKind(app: AppKind, index: number, z: number, letters: number): SignKind {
  if (app === 'browser' || app === 'chat') return 'roof'
  const tall = z >= letters * 9 + 14
  if (app === 'notes') return tall ? 'blade' : 'wall'
  if (app === 'code') return tall ? 'blade' : 'roof'
  return (['roof', 'wall', tall ? 'blade' : 'roof'] as const)[index % 3]
}

/** A drawn sign: its board, what holds it, and letters placed by a matrix so they lie in the wall's plane. */
export type Sign = { board: string; quad: P2[]; legs: string; letters: { t: string; m: string }[]; size: number; tone: number; glow: P2; foot: P2 }

/** `za`, `zb`: how high it is at each end. */
export type Wall = { a: P2; b: P2; top: number; za: number; zb: number; len: number }
/** The walls turned to the viewer, each running left to right on screen, the widest one first. */
export function walls(c: Camera, p: Prism): Wall[] {
  const out: (Wall & { px: number })[] = []
  p.base.forEach((from, i) => {
    const j = (i + 1) % p.base.length
    const to = p.base[j]
    if ((to[1] - from[1]) * Math.sin(c.theta) - (to[0] - from[0]) * Math.cos(c.theta) <= 0.001) return
    const flip = project(c, ...from)[0] > project(c, ...to)[0]
    const [a, b] = flip ? [to, from] : [from, to]
    const [zi, zj] = [p.tops?.[i] ?? p.z1, p.tops?.[j] ?? p.z1]
    out.push({ a, b, top: Math.min(zi, zj), za: flip ? zj : zi, zb: flip ? zi : zj, len: Math.hypot(b[0] - a[0], b[1] - a[1]), px: Math.abs(project(c, ...a)[0] - project(c, ...b)[0]) })
  })
  return out.sort((x, y) => y.px - x.px)
}

const r2 = (n: number) => Math.round(n * 100) / 100
/** Where text sits when it starts `t` cells along a wall, `z` up, and runs along it. */
function lay(c: Camera, w: Wall, t: number, z: number): string {
  const [ax, ay] = project(c, ...w.a)
  const [bx, by] = project(c, ...w.b)
  const k = 1 / (w.len * c.scale)
  const u = t / w.len
  return `matrix(${r2((bx - ax) * k)} ${r2((by - ay) * k)} 0 1 ${r2(ax + (bx - ax) * u)} ${r2(ay + (by - ay) * u - z)})`
}

/** How much wall a sign that runs down has. */
const w0 = (p: Prism) => Math.min(p.z1, ...(p.tops ?? [])) - p.z0

/** Letters are this wide for their size (the mono face). */
const WIDE = 0.62

/** `as`: hang it this way, whatever the app. */
export function signFor(c: Camera, b: Building, app: string, as?: SignKind): Sign | null {
  if (b.kind !== 'window' || b.closed) return null
  const text = signText(app)
  const top = b.solids.reduce((m, s) => (s.z1 > m.z1 ? s : m))
  if (!text || top.z1 < 14) return null
  const kind = as ?? signKind(b.app, b.index, top.z1, text.length)
  // Neighbors never share a color, even in a row of the same app.
  const tone = (b.index + [...b.key.split(':')[0]].reduce((n, ch) => n + ch.charCodeAt(0), 0)) % 3
  // A round tower has no wide wall: its sign stands on a square over it.
  const round = top.base.length > 4
  const mid: P2 = [top.base.reduce((n, q) => n + q[0], 0) / top.base.length, top.base.reduce((n, q) => n + q[1], 0) / top.base.length]
  const base: Prism = round ? { ...top, base: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [mid[0] + x, mid[1] + y] as P2) } : top
  const w = walls(c, base)[0]
  if (!w) return null
  const at = (t: number, z: number): P2 => {
    const u = t / w.len
    return project(c, w.a[0] + (w.b[0] - w.a[0]) * u, w.a[1] + (w.b[1] - w.a[1]) * u, z)
  }
  const quad = (t0: number, t1: number, z0: number, z1: number) => [at(t0, z0), at(t1, z0), at(t1, z1), at(t0, z1)]
  const foot = project(c, mid[0], mid[1])

  if (kind === 'blade') {
    const size = Math.min(12, ((as ? w0(top) : top.z1) - 12) / text.length)
    const wide = (size * 1.15) / c.scale
    // On the edge nearest the viewer, where nothing of the building hides it.
    const right = depth(c, ...w.b) > depth(c, ...w.a)
    const t0 = right ? w.len - wide - 0.12 : 0.12
    const z1 = w.top - 4
    const board = quad(t0, t0 + wide, z1 - size * text.length - 4, z1)
    return {
      board: path(board),
      quad: board,
      legs: '',
      letters: [...text].map((ch, i) => ({ t: ch, m: lay(c, w, t0 + wide / 2, z1 - 2 - size * (i + 0.84)) })),
      size,
      tone,
      glow: at(t0 + wide / 2, z1 - (size * text.length) / 2),
      foot,
    }
  }
  const room = (w.len + (kind === 'roof' ? 0.7 : -0.3)) * c.scale
  const size = Math.max(6, Math.min(kind === 'roof' ? 15 : 12, room / (text.length * WIDE + 0.8)))
  const wide = (size * (text.length * WIDE + 0.8)) / c.scale
  const t0 = (w.len - wide) / 2
  const z0 = kind === 'roof' ? top.z1 + 6 : w.top - size * 1.35 - 5
  const z1 = z0 + size * 1.35
  const leg = (t: number) => path([at(t, top.z1), at(t, z0)], false)
  const board = quad(t0, t0 + wide, z0, z1)
  return {
    board: path(board),
    quad: board,
    legs: kind === 'roof' ? leg(t0 + wide * 0.2) + leg(t0 + wide * 0.8) : '',
    letters: [{ t: text, m: lay(c, w, w.len / 2, z0 + size * 0.34) }],
    size,
    tone,
    glow: at(w.len / 2, (z0 + z1) / 2),
    foot,
  }
}

/** The time on Today's roof, facing the viewer. */
export function clockSign(c: Camera, z: number, text: string): { board: string; legs: string; x: number; y: number } {
  const [x, y] = project(c, 0, 0, z)
  const w = text.length * 4.9 + 9
  const box = path([[x - w, y - 34], [x + w, y - 34], [x + w, y - 10], [x - w, y - 10]])
  return { board: box, legs: `M${x - w * 0.55} ${y - 10}V${y + 1}M${x + w * 0.55} ${y - 10}V${y + 1}`, x, y: y - 16.5 }
}

/** Head and tail lights left on the four streets: one color each way, in broken runs. */
export function trails(c: Camera, half: number): [string, string] {
  const out: [string, string] = ['', '']
  ;[-3.5, 3.5].forEach((s, k) => {
    for (const way of [0, 1] as const) {
      for (const turned of [false, true]) {
        const lane = s + (way ? 0.24 : -0.24)
        for (let a = -half; a < half; ) {
          const run = 0.7 + noise(a + k, lane + (turned ? 9 : 0)) * 2.4
          const to = Math.min(half, a + run)
          if (noise(lane + a, k + way + (turned ? 5 : 0)) > 0.42) out[way] += path(turned ? [project(c, a, lane), project(c, to, lane)] : [project(c, lane, a), project(c, lane, to)], false)
          a = to + 0.35
        }
      }
    }
  })
  return out
}

/** Neon on the far blocks: an edge lit from top to bottom, or a small blank sign. By tone. */
export function farNeon(c: Camera, blocks: Prism[]): string[] {
  const out = ['', '', '']
  blocks.forEach((b, i) => {
    if (b.z0 > 0 || b.z1 < 13) return
    const roll = noise(i, b.z1)
    if (roll > 0.8) return
    const w = walls(c, b)[0]
    if (!w) return
    const at = (u: number, z: number) => project(c, w.a[0] + (w.b[0] - w.a[0]) * u, w.a[1] + (w.b[1] - w.a[1]) * u, z)
    const tone = Math.floor(noise(b.z1, i) * 3)
    out[tone] += roll < 0.4 ? path([at(0.12, b.z1 * 0.15), at(0.12, b.z1 * 0.9)], false) : path([at(0.35, b.z1 - 4), at(0.85, b.z1 - 4), at(0.85, b.z1 - 9), at(0.35, b.z1 - 9)])
  })
  return out
}
