// The cars on the Map's roads (roads.ts): a few small models (vehicles.ts), slow, so the city lives without calling for
// attention. They are moved ten times a second on a canvas of their own, and drawn only where their road can be seen.
// Scenery: parked cars are still the saved tabs. With Motion off they stand still.

import { useContext, useEffect, type RefObject } from 'react'
import { beat, movedFor, Moves, useCalm, useHidden } from '../../kit/motion'
import { HALF } from './city'
import { noise } from './cityDetail'
import { depth, project, type Camera, type P2 } from './iso'
import { edgeAt, heightAt, lane, onSpiral, onStreet, type Spiral, type Street } from './roads'
import { CARS, drawModel, type Paint } from './vehicles'

export type Traffic = {
  cam: Camera
  k: number
  ox: number
  oy: number
  /** What of the city the board shows. */
  see: { x0: number; x1: number; y0: number; y1: number }
  lines: Street[]
  spirals: Spiral[]
  more: boolean
  heights: Map<string, Map<number, number>>
  /** Where the lower and the upper roads can be seen. */
  below: Sheet
  above: Sheet
  simple: boolean
  /** How many of the sheets' pixels one CSS pixel is. */
  fine: number
}
/** Where a road can be seen, read from a painted sheet once: asking it is far cheaper than cutting a picture ten times a second. */
export type Sheet = { w: number; h: number; on: Uint8Array }
export function read(g: CanvasRenderingContext2D): Sheet {
  const { width: w, height: h } = g.canvas
  const px = g.getImageData(0, 0, w, h).data
  const on = new Uint8Array(w * h)
  for (let i = 0; i < on.length; i++) on[i] = px[i * 4 + 3] > 127 ? 1 : 0
  return { w, h, on }
}
/** From the drawing's units to a sheet's pixels. */
export type Fit = { k: number; x: number; y: number }
const open = (s: Sheet, f: Fit, p: P2) => {
  const [x, y] = [Math.round(p[0] * f.k + f.x), Math.round(p[1] * f.k + f.y)]
  return x >= 0 && y >= 0 && x < s.w && y < s.h && s.on[y * s.w + x] === 1
}
/** One car to draw: where, which model, its color, the way it heads in quarter turns, and how much of it can be seen. */
export type Car = { p: P2; model: number; tone: number; way: number; seen: number }
/** How much of a car between its nose and its tail `sheet` lets through, 0 to 1. */
export function seenOf(nose: P2, tail: P2, sheet: Sheet, fit: Fit): number {
  let n = 0
  for (let i = 0; i < 5; i++) n += open(sheet, fit, [nose[0] + ((tail[0] - nose[0]) * i) / 4, nose[1] + ((tail[1] - nose[1]) * i) / 4]) ? 1 : 0
  return n / 5
}

/** The theme's colors for cars: most are plain, a few are painted. */
export function carInk(of: (name: string) => string): Paint[] {
  const [bg, core] = [of('--bg'), of('--core')]
  const own = (body: string, trim: string): Paint => ({ body, trim, glass: `color-mix(in srgb, ${of('--neon-1')} 34%, ${bg})`, bg, core })
  const plain = (n: number) => `color-mix(in srgb, ${of('--text')} ${n}%, ${bg})`
  const painted = (n: string) => `color-mix(in srgb, ${of(n)} 62%, ${bg})`
  return [own(plain(62), of('--mark')), own(plain(40), plain(66)), own(plain(80), of('--neon-0')), own(painted('--neon-1'), plain(50)), own(painted('--neon-0'), plain(70))]
}
/** Draws cars from pictures of their models, each made once for a color and a heading. */
export function garage(cam: Camera, ink: Paint[], px: number) {
  const kept = new Map<string, HTMLCanvasElement>()
  const half = cam.scale * 1.05
  return (g: CanvasRenderingContext2D, cars: Car[]) => {
    for (const c of cars) {
      const id = `${c.model} ${c.tone} ${c.way}`
      let pic = kept.get(id)
      if (!pic) {
        pic = document.createElement('canvas')
        pic.width = pic.height = Math.ceil(half * 2 * px)
        const s = pic.getContext('2d')
        if (!s) continue
        s.setTransform(px, 0, 0, px, pic.width / 2, pic.height / 2)
        drawModel(s, cam, CARS[c.model], (c.way * Math.PI) / 2, ink[c.tone])
        kept.set(id, pic)
      }
      // Half hidden it is nearly gone, so no pale car is left standing beside a wall.
      g.globalAlpha = Math.max(0, Math.min(1, (c.seen - 0.45) / 0.35))
      g.drawImage(pic, c.p[0] - half, c.p[1] - half, half * 2, half * 2)
    }
    g.globalAlpha = 1
  }
}
/** The car a number stands for: its model and its color, always the same. */
export const carOf = (n: number) => ({ model: [0, 1, 2, 0, 3, 4, 0, 1][Math.floor(noise(n, 61) * 8) % 8], tone: [0, 1, 0, 1, 2, 0, 1, 3, 4, 0][Math.floor(noise(n, 67) * 10) % 10] })
/** The roads' time in seconds, the same for both canvases, so a car goes on from one to the other. */
export const clock = (moves: boolean) => 40 + (moves ? movedFor() : 0)
/** Which quarter turn a car heads: along x or y, up or down it. */
export const wayOf = (turned: boolean, way: number) => (turned ? (way > 0 ? 0 : 2) : way > 0 ? 1 : 3)

const LANES = [[1, 0.2], [-1, -0.2]] as const
/** The cars past the workspaces: those on the lower roads, then those on the upper ones. */
function far(t: Traffic, now: number): [Car[], Car[]] {
  const out: [Car[], Car[]] = [[], []]
  const { cam, see } = t
  const sheets = [t.below, t.above]
  const fit: Fit = { k: t.k * t.fine, x: t.ox * t.fine, y: t.oy * t.fine }
  const [sin, cos] = [Math.sin(cam.theta), Math.cos(cam.theta)]
  const inside = ([x, y]: P2) => x > see.x0 - 10 && x < see.x1 + 10 && y > see.y0 - 10 && y < see.y1 + 10
  for (const s of t.lines) {
    const seen = t.heights.get(`${s.turned}${s.a}`)
    if (!seen) continue
    // How far the board reaches along this street, with room for the heights.
    const [m, n] = s.turned ? [cos, sin * cam.tilt] : [-sin, cos * cam.tilt]
    const [x, y] = project(cam, ...onStreet(s, 0))
    const cut = (from: number, to: number, at: number, by: number) => [(from - at) / (by * cam.scale), (to - at) / (by * cam.scale)].sort((p, q) => p - q)
    const [a, b] = [cut(see.x0, see.x1, x, m), cut(see.y0 - 110, see.y1 + 110, y, n)]
    const [u0, u1] = [Math.max(a[0], b[0], -400), Math.min(a[1], b[1], 400)]
    if (u0 >= u1) continue
    for (const [way, side] of LANES)
      for (const { u, id } of lane(s, way, now, u0, u1)) {
        if (Math.abs(s.at) < HALF) {
          if (Math.abs(u) < HALF + 0.3) continue
          if (t.more && s.a === -1 && u > HALF && u < HALF + 7) continue
          if (s.a === 0 && !s.turned && Math.abs(u) < HALF + 7.2) {
            const [p, q] = onStreet(s, u)
            if (depth(cam, p, q) > edgeAt(p * cos - q * sin, sin, cos)) continue
          }
        }
        const z = heightAt(cam, s, u, seen)
        const out0 = side * (s.wide / 0.45)
        const p = project(cam, ...onStreet(s, u, out0), z)
        if (!inside(p)) continue
        const end = (d: number) => project(cam, ...onStreet(s, u + d, out0), z)
        const high = z > 8 ? 1 : 0
        const part = seenOf(end(0.4), end(-0.4), sheets[high], fit)
        if (part) out[high].push({ p, ...carOf(id), way: wayOf(s.turned, way), seen: part })
      }
  }
  for (const s of t.spirals) {
    if (!inside(project(cam, ...s.at, s.z0 + 40))) continue
    const end = s.turns * Math.PI * 2
    for (let i = 0; i < 2; i++) {
      const way = i % 2 ? 1 : -1
      const a = (((now * 0.3 * way + i * 5.9 + noise(i, s.seed) * 4) % end) + end) % end
      const q = onSpiral(s, a, s.r + (way > 0 ? 0.16 : -0.16))
      const p = project(cam, ...q.p, q.z)
      const part = seenOf([p[0] - 5, p[1]], [p[0] + 5, p[1]], t.below, fit)
      // It heads along the bend, to the nearest eighth of a turn.
      if (part) out[0].push({ p, ...carOf(s.seed + i), way: (Math.round((a / (Math.PI / 2) + way) * 2) / 2) % 4, seen: part })
    }
  }
  return out
}

/** Keeps the cars of `traffic` moving on `ref`. */
export function useCars(ref: RefObject<HTMLCanvasElement | null>, traffic: Traffic | null, size: { w: number; h: number }, /** How much of the picture lies past the board, on each side: no cars there. */ past: number) {
  const { on, look } = useContext(Moves)
  const calm = useCalm()
  const hidden = useHidden()
  const [w, h] = [size.w - past * 2, size.h - past * 2]
  useEffect(() => {
    const el = ref.current
    const g = el?.getContext('2d')
    if (!el || !g || w <= 0 || h <= 0) return
    if (!traffic) return void g.clearRect(0, 0, el.width, el.height)
    const css = getComputedStyle(el)
    const of = (n: string) => css.getPropertyValue(n).trim()
    const dpr = Math.min(1.25, window.devicePixelRatio || 1)
    const draw = garage(traffic.cam, carInk(of), dpr * traffic.k)
    const [cw, ch] = [Math.ceil(w * dpr), Math.ceil(h * dpr)]
    const frame = () => {
      const now = clock(on && !calm)
      if (el.width !== cw) el.width = cw
      if (el.height !== ch) el.height = ch
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, cw, ch)
      g.setTransform(dpr * traffic.k, 0, 0, dpr * traffic.k, dpr * (traffic.ox - past), dpr * (traffic.oy - past))
      for (const cars of far(traffic, now)) draw(g, cars)
    }
    frame()
    if (on && !calm && !hidden) return beat(frame, 100)
  }, [ref, traffic, w, h, past, on, calm, hidden, look])
}
