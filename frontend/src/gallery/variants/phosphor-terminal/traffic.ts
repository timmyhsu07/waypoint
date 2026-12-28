// The cars on the Map's roads (roads.ts): short streaks of light, white coming and red going, as from far above at night. They
// are moved ten times a second on a canvas of their own, and drawn only where their road can be seen. Scenery: parked cars are
// still the saved tabs. With Motion off they stand still.

import { useContext, useEffect, useRef, type RefObject } from 'react'
import { beat, Moves, useCalm, useHidden } from '../../kit/motion'
import { HALF } from './city'
import { noise } from './cityDetail'
import { depth, project, type Camera, type P2 } from './iso'
import { edgeAt, heightAt, lane, onSpiral, onStreet, type Spiral, type Street } from './roads'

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
type Streaks = { coming: P2[]; going: P2[]; noses: { coming: P2[]; going: P2[] } }
export const streaks = (): Streaks => ({ coming: [], going: [], noses: { coming: [], going: [] } })
const PARTS = 3
/** Adds a car between two points of the screen, only what `sheet` lets through: white if it comes nearer, red if it goes. */
export function add(to: Streaks, nose: P2, tail: P2, sheet: Sheet, fit: Fit) {
  const way = nose[1] >= tail[1] ? 'coming' : 'going'
  const at = (i: number): P2 => [nose[0] + ((tail[0] - nose[0]) * i) / PARTS, nose[1] + ((tail[1] - nose[1]) * i) / PARTS]
  let from = -1
  for (let i = 0; i <= PARTS; i++) {
    const free = open(sheet, fit, at(i))
    if (free && from < 0) from = i
    if (from >= 0 && (!free || i === PARTS)) {
      const end = free ? i : i - 1
      if (end > from) to[way].push(at(from), at(end))
      if (!from) to.noses[way].push(nose)
      from = -1
    }
  }
}

/** Draws streaks: a glow, the light, and a bright point at its nose. */
export function shine(g: CanvasRenderingContext2D, s: Streaks, ink: { coming: string; going: string; core: string }, wide: number, alpha: number) {
  for (const way of ['coming', 'going'] as const) {
    const at = s[way]
    if (!at.length) continue
    const d = new Path2D()
    for (let i = 0; i < at.length; i += 2) {
      d.moveTo(at[i][0], at[i][1])
      d.lineTo(at[i + 1][0], at[i + 1][1])
    }
    g.lineCap = 'round'
    g.strokeStyle = ink[way]
    g.lineWidth = wide * 3.2
    g.globalAlpha = alpha * 0.22
    g.stroke(d)
    g.lineWidth = wide
    g.globalAlpha = alpha
    g.stroke(d)
    g.fillStyle = way === 'coming' ? ink.core : ink.going
    const r = wide * 0.62
    for (const p of s.noses[way]) g.fillRect(p[0] - r, p[1] - r, r * 2, r * 2)
  }
  g.globalAlpha = 1
}

const LANES = [[1, 0.2], [-1, -0.2]] as const
/** The cars past the workspaces, for the lower and the upper roads. */
function far(t: Traffic, now: number): [Streaks, Streaks] {
  const out: [Streaks, Streaks] = [streaks(), streaks()]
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
      for (const u of lane(s, way, now, u0, u1, t.simple ? 2.4 : 1)) {
        if (Math.abs(s.at) < HALF) {
          if (Math.abs(u) < HALF + 0.3) continue
          if (t.more && s.a === -1 && u > HALF && u < HALF + 7) continue
          if (s.a === 0 && !s.turned && Math.abs(u) < HALF + 7.2) {
            const [p, q] = onStreet(s, u)
            if (depth(cam, p, q) > edgeAt(p * cos - q * sin, sin, cos)) continue
          }
        }
        const z = heightAt(cam, s, u, seen)
        const nose = project(cam, ...onStreet(s, u, side * (s.wide / 0.45)), z)
        if (!inside(nose)) continue
        const back = u - way * (s.pace > 3 ? 0.62 : 0.4)
        const high = z > 8 ? 1 : 0
        add(out[high], nose, project(cam, ...onStreet(s, back, side * (s.wide / 0.45)), heightAt(cam, s, back, seen)), sheets[high], fit)
      }
  }
  for (const s of t.spirals) {
    if (!inside(project(cam, ...s.at, s.z0 + 40))) continue
    const end = s.turns * Math.PI * 2
    for (let i = 0; i < 9; i++) {
      const way = i % 2 ? 1 : -1
      const p = (((now * 0.62 * way + i * 1.9 + noise(i, s.seed)) % end) + end) % end
      const at = (a: number) => {
        const q = onSpiral(s, Math.max(0, Math.min(end, a)), s.r + (way > 0 ? 0.16 : -0.16))
        return project(cam, ...q.p, q.z)
      }
      add(out[0], at(p), at(p - way * 0.2), t.below, fit)
    }
  }
  return out
}

/** Keeps the cars of `traffic` moving on `ref`. */
export function useCars(ref: RefObject<HTMLCanvasElement | null>, traffic: Traffic | null, size: { w: number; h: number }) {
  const { on, look } = useContext(Moves)
  const calm = useCalm()
  const hidden = useHidden()
  const start = useRef(0)
  const { w, h } = size
  useEffect(() => {
    const el = ref.current
    const g = el?.getContext('2d')
    if (!el || !g || !w || !h) return
    if (!traffic) return void g.clearRect(0, 0, el.width, el.height)
    const css = getComputedStyle(el)
    const of = (n: string) => css.getPropertyValue(n).trim()
    const ink = { coming: `color-mix(in srgb, ${of('--mark')} 45%, ${of('--core')})`, going: of('--hot'), core: of('--core') }
    // Soft streaks need no finer pixels than this.
    const dpr = Math.min(1.5, window.devicePixelRatio || 1)
    const [cw, ch] = [Math.ceil(w * dpr), Math.ceil(h * dpr)]
    start.current ||= performance.now()
    const frame = () => {
      const now = 40 + (performance.now() - start.current) / 1000
      if (el.width !== cw) el.width = cw
      if (el.height !== ch) el.height = ch
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, cw, ch)
      g.setTransform(dpr * traffic.k, 0, 0, dpr * traffic.k, dpr * traffic.ox, dpr * traffic.oy)
      far(traffic, now).forEach((cars, i) => shine(g, cars, ink, traffic.simple ? 1.9 : 1.5, i ? 0.95 : 0.8))
    }
    frame()
    if (on && !calm && !hidden) return beat(frame, 100)
  }, [ref, traffic, w, h, on, calm, hidden, look])
}
