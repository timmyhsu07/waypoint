// The Map's roads (0.19): a city without a ground. Every block stands at a height of its own, and the streets between them
// run at different ones: deep streets, streets that pass through the workspaces' rock, expressways over them, and spirals that
// join them. All of it comes from each corner's own number, so a road is always where it was. Drawn by Sprawl.tsx past the
// workspaces and by Terrain.tsx among them; the cars are Traffic.tsx.

import { HALF, plotAt, type Plot } from './city'
import { noise } from './cityDetail'
import { depth, project, type Camera, type P2 } from './iso'

/** Blocks of 6 with streets of 1, as in the workspaces' own part of the city. */
export const PITCH = 7
/** How high each workspace's plot stands, in screen pixels: terraces, so no two beside each other are level. */
const LIFT = [12, -4, -14, 6, -10, 8, -20]
const lifted = new WeakMap<Camera, Camera[]>()
/** The camera for what stands on a plot: the same view, with the plot's own height as its ground. */
export function onPlot(c: Camera, index: number): Camera {
  let all = lifted.get(c)
  if (!all) lifted.set(c, (all = LIFT.map((z) => ({ ...c, cy: c.cy - z }))))
  return all[index]
}
export const liftOf = (index: number) => LIFT[index]

/** How near the viewer the workspaces' part reaches, on a line that runs `l` cells beside its middle. */
export function edgeAt(l: number, sin: number, cos: number): number {
  const ends = [sin ? [(-HALF - l * cos) / sin, (HALF - l * cos) / sin] : [-99, 99], cos ? [(-HALF + l * sin) / cos, (HALF + l * sin) / cos] : [-99, 99]].map((e) => e.sort((a, b) => a - b))
  const [from, to] = [Math.max(ends[0][0], ends[1][0]), Math.min(ends[0][1], ends[1][1])]
  return from < to ? to : -Infinity
}
/** How high something at `x`, `y` may reach before it stands in front of a workspace. */
export function headroom(c: Camera, x: number, y: number, r = 0): number {
  const [sin, cos] = [Math.sin(c.theta), Math.cos(c.theta)]
  const near = depth(c, x, y) - edgeAt(x * cos - y * sin, sin, cos)
  return near > -r - 0.5 && Number.isFinite(near) ? (near - r) * c.scale * c.tilt * 0.92 : Infinity
}

/** How deep a block stands. The ones around the workspaces are the lowest, so those stand on a cliff. */
export function floorOf(i: number, j: number): number {
  const r = Math.max(Math.abs(i), Math.abs(j))
  if (r < 2) return 0
  if (r === 2) return -58 - Math.round(noise(i * 3 + 5, j * 7 + 1) * 34)
  return [-104, -74, -46, -20, 6][Math.floor(noise(i * 5 + 3, j * 3 + 8) * 5) % 5]
}
/** A block with no buildings, where a spiral of road joins the levels. */
export const spiralAt = (i: number, j: number, more: boolean) => Math.max(Math.abs(i), Math.abs(j)) > 1 && !(more && ((i === 2 && (j === -1 || j === 0)) || (j === 2 && (i === -1 || i === 0)))) && noise(i * 3 + 1, j * 5 + 2) > 0.93

// ---- streets, a line each: `turned` runs along x at one y, the others along y at one x
export type Street = { turned: boolean; /** Which line of streets: it stands at `a` * 7 + 3.5. */ a: number; at: number; /** Cells a second, and cells from car to car. */ pace: number; gap: number; wide: number }
const HIGH = [[-88, -30, 26, 58], [-60, -8, 42, 76]]
export const node = (b: number) => b * PITCH - 3.5

/** The rings of streets around the workspaces, and those that pass through their part of the city. */
function own(turned: boolean, a: number, b: number): number | null {
  const u = Math.abs(node(b))
  if (u > HALF + 1) return null
  if (a === 1 || a === -2) return -36
  // One expressway crosses over the middle, two streets reach its edge, and the others go through the rock.
  if (a === 0 && !turned) return OVER
  if (turned && (a === 0 || b === -1)) return 0
  if (a === 0 || a === -1) return -16
  return null
}
/** How high the expressway over the workspaces runs. */
export const OVER = 46
/** How high a street is at a corner. Streets that cross never share a height. */
export function corner(c: Camera, s: Pick<Street, 'turned' | 'a' | 'at'>, b: number): number {
  const fixed = own(s.turned, s.a, b)
  if (fixed !== null) return fixed
  const all = HIGH[s.turned ? 1 : 0]
  const z = all[Math.floor(noise(s.a * 7 + (s.turned ? 40 : 3), Math.floor((b + (s.a & 1)) / 2)) * 4) % 4]
  const [x, y] = s.turned ? [node(b), s.at] : [s.at, node(b)]
  return z <= headroom(c, x, y, 1.2) ? z : all[0]
}
const smooth = (t: number) => t * t * (3 - 2 * t)
/** How high it is `u` cells along: level at the corners, a ramp between them. */
export function heightAt(c: Camera, s: Street, u: number, seen: Map<number, number>): number {
  const b = Math.floor((u + 3.5) / PITCH)
  const z = (n: number) => {
    let v = seen.get(n)
    if (v === undefined) seen.set(n, (v = corner(c, s, n)))
    return v
  }
  const t = Math.max(0, Math.min(1, ((u - node(b)) / PITCH - 0.12) / 0.76))
  return z(b) + (z(b + 1) - z(b)) * smooth(t)
}
export function street(turned: boolean, a: number): Street {
  const n = a * 5 + (turned ? 31 : 0)
  const fast = (a === 0 && !turned) || noise(n, 4) > 0.55
  return { turned, a, at: a * PITCH + 3.5, pace: fast ? 1.5 : 0.95, gap: fast ? 15 : 20, wide: fast ? 0.5 : 0.42 }
}
/** A place on a street: `side` cells beside its middle. */
export const onStreet = (s: Street, u: number, side = 0): P2 => (s.turned ? [u, s.at + side] : [s.at + side, u])

/** A road's piece as shapes: its deck, the edge that shows under it, and its two border lines. */
export type Piece = { deck: P2[]; edge: P2[][]; rails: [P2[], P2[]]; z: number }
const THICK = 4.5
/** `mid`: the middle of the road, point by point, with its height; `out`: which way is sideways there. */
export function piece(c: Camera, mid: { p: P2; z: number; out: P2 }[], wide: number): Piece {
  const side = (w: number, down = 0) => mid.map(({ p, z, out }) => project(c, p[0] + out[0] * w, p[1] + out[1] * w, z - down))
  const [l, r] = [side(-wide), side(wide)]
  const [ld, rd] = [side(-wide, THICK), side(wide, THICK)]
  return { deck: [...l, ...[...r].reverse()], edge: [[...l, ...ld.reverse()], [...r, ...rd.reverse()]], rails: [l, r], z: mid.reduce((n, m) => n + m.z, 0) / mid.length }
}
/** A piece of a street from `u0` to `u1`. */
export function along(c: Camera, s: Street, u0: number, u1: number, z: (u: number) => number): Piece {
  const n = Math.max(1, Math.ceil(Math.abs(u1 - u0) / 1.2))
  const out: P2 = s.turned ? [0, 1] : [1, 0]
  return piece(c, Array.from({ length: n + 1 }, (_, i) => {
    const u = u0 + ((u1 - u0) * i) / n
    return { p: onStreet(s, u), z: z(u), out }
  }), s.wide)
}

// ---- spirals
export type Spiral = { at: P2; z0: number; turns: number; r: number; seed: number }
export const RISE = 34
export function spiral(c: Camera, i: number, j: number): Spiral {
  const at: P2 = [i * PITCH, j * PITCH]
  const z0 = floorOf(i, j) - 30
  const top = Math.min(z0 + RISE * 4, headroom(c, ...at, 2.6))
  return { at, z0, turns: Math.max(1, (top - z0) / RISE), r: 2.25, seed: Math.abs(i * 31 + j * 17) }
}
export const onSpiral = (s: Spiral, a: number, r = s.r): { p: P2; z: number; out: P2 } => {
  const out: P2 = [Math.cos(a), Math.sin(a)]
  return { p: [s.at[0] + out[0] * r, s.at[1] + out[1] * r], z: s.z0 + (a / (Math.PI * 2)) * RISE, out }
}
/** Its road in short pieces, lowest first. */
export function coil(c: Camera, s: Spiral): Piece[] {
  const each = Math.PI / 5
  return Array.from({ length: Math.floor((s.turns * Math.PI * 2) / each) }, (_, k) => piece(c, [0, 1, 2].map((q) => onSpiral(s, (k + q / 2) * each)), 0.36))
}

// ---- the rock under the workspaces: each plot goes down as one enormous building
/** The plots' outlines with their heights, and Today's square, the farthest first. */
export function rocks(c: Camera, count: number): { base: P2[]; top: number; seed: number }[] {
  const all = [...Array.from({ length: count }, (_, i) => ({ p: plotAt(i), top: LIFT[i], seed: i + 1 })), { p: { x: -3, y: -3, w: 6, h: 6 } as Plot, top: 0, seed: 40 }]
  const [gx, gy] = [Math.sin(c.theta), Math.cos(c.theta)]
  // Two plots never overlap, so on some axis one ends before the other starts.
  const nearer = (a: Plot, b: Plot) => (a.x + a.w <= b.x ? -gx : b.x + b.w <= a.x ? gx : 0) + (a.y + a.h <= b.y ? -gy : b.y + b.h <= a.y ? gy : 0)
  return all.sort((a, b) => nearer(a.p, b.p)).map(({ p, top, seed }) => ({ base: [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]] as P2[], top, seed }))
}
/** The walls of an upright block that face the viewer, each from its left end to its right one. */
export function wallsOf(c: Camera, base: P2[]): [P2, P2][] {
  return base.flatMap((a, i): [P2, P2][] => {
    const b = base[(i + 1) % base.length]
    if ((b[1] - a[1]) * Math.sin(c.theta) - (b[0] - a[0]) * Math.cos(c.theta) <= 0.001) return []
    return [project(c, ...a)[0] < project(c, ...b)[0] ? [a, b] : [b, a]]
  })
}

// ---- cars
/** Where the cars of one lane are at `t`, from `u0` to `u1`: endless, few and never in step, each with a number of its own. `way` is 1 or -1. */
export function lane(s: Street, way: 1 | -1, t: number, u0: number, u1: number): { u: number; id: number }[] {
  const { gap } = s
  const run = t * s.pace * way
  const out: { u: number; id: number }[] = []
  for (let k = Math.floor((u0 - run) / gap) - 1; k <= Math.ceil((u1 - run) / gap); k++) {
    const luck = noise(k * 3 + s.a, way * 7 + (s.turned ? 2 : 0))
    if (luck < 0.2) continue
    const u = k * gap + run + luck * gap * 0.7
    if (u >= u0 && u <= u1) out.push({ u, id: k * 13 + s.a * 101 + way * 7 + (s.turned ? 50 : 0) })
  }
  return out
}
