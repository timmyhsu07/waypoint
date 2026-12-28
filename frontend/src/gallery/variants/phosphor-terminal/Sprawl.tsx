// The city beyond the workspaces (0.19): it goes on for as far as the Map is moved or zoomed out, block after block, and gets
// dimmer the farther it is, so the workspaces stay the brightest thing on the Map. It has no ground: blocks stand at heights of
// their own on walls that go down into the dark, with roads between them on many levels (roads.ts). Scenery only: everything
// comes from its corner's own number, so it always looks the same. A canvas under the city, drawn when something changes, and
// a second one over it for the cars.

import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { HOME, type View } from '../../kit/drag'
import { atWork, Moves } from '../../kit/motion'
import { HALF } from './city'
import { noise } from './cityDetail'
import { DESIGNS, raise, type Look } from './designs'
import { depth, project, type Camera, type P2 } from './iso'
import { PITCH, along, coil, edgeAt, floorOf, headroom, heightAt, node, rocks, spiral, spiralAt, street, wallsOf, type Piece, type Spiral, type Street } from './roads'
import { facesOf } from './towers'
import { read, useCars, type Sheet, type Traffic } from './traffic'

export type Far = { at: P2; w: number; z: number; look: Look; seed: number; r: number }

/** One block's buildings. Empty where a workspace has its plot. */
export function blockAt(i: number, j: number, more: boolean): Far[] {
  if (Math.abs(i) < 2 && Math.abs(j) < 2) return []
  if (more && ((i === 2 && (j === -1 || j === 0)) || (j === 2 && (i === -1 || i === 0)))) return []
  const roll = noise(i * 3 + 1, j * 5 + 2)
  // Now and then a square with a spiral of road, or nothing at all.
  if (roll > 0.93) return []
  const lots: [number, number, number][] = roll < 0.16 ? [[0, 0, 3.9]] : roll < 0.4 ? [[-1.45, -1.45, 2.5], [1.45, -1.3, 2.3], [0.2, 1.6, 2.5]] : [[-1.5, -1.5, 2.3], [1.5, -1.5, 2.4], [-1.5, 1.5, 2.4], [1.5, 1.5, 2.2]]
  return lots.map(([x, y, w], k) => {
    const seed = Math.abs((i * 73 + j * 151 + k * 37) % 997)
    const at: P2 = [i * PITCH + x, j * PITCH + y]
    return { at, w: w * (0.8 + noise(seed, 2) * 0.2), z: 12 + noise(seed, 5) ** 2 * (k || w < 3 ? 74 : 118), look: { design: Math.floor(noise(seed, 8) * DESIGNS.length) % DESIGNS.length, copy: seed % 5 }, seed, r: Math.max(Math.abs(at[0]), Math.abs(at[1])) }
  })
}
/** How bright a building `r` cells from the middle is: lit like the workspaces' own, only a little dimmer, and a little more
    so the farther it is. */
export const dim = (r: number) => 0.5 + 0.2 * Math.exp(-Math.max(0, r - HALF) / 20)
/** The rock and the roads between them, which stay back. */
const faint = (r: number) => 0.2 + 0.42 * Math.exp(-Math.max(0, r - HALF) / 17)

const shapeOf = (all: P2[][], close = true) => {
  const d = new Path2D()
  for (const q of all) {
    q.forEach((p, i) => (i ? d.lineTo(p[0], p[1]) : d.moveTo(p[0], p[1])))
    if (close) d.closePath()
  }
  return d
}
type Part = { walls: Path2D; roof: Path2D; light: boolean; warm: Path2D | null; cool: Path2D | null }
/** One thing to paint. `front`: it stands before the workspaces' rock. */
type Item = { near: number; z: number; front: boolean; /** Where it stands, and how far it reaches to the sides and down. */ at: P2; pad: number; down: number; paint: () => void }

/** One picture of the city: canvases side by side, since one this large would hold a frame up. */
type Face = { el: HTMLDivElement; tiles: HTMLCanvasElement[]; key: string; place: string; side: string; view: View; traffic: Traffic | null }
/** The one the Map opens with, and Fit goes back to: it is there at once instead of being drawn again. */
let kept: Face | null = null
/** The same city at less than half its size, drawn when there is nothing else to do: it stands in when the Map is zoomed out, until the
    sharp one is there. */
let half: Face | null = null
const HALVED = 0.4
/** Where the roads of the last picture can be seen. */
let latest: Traffic | null = null
/** How many blocks and roads one frame draws. */
const SLICE = 60
/** The same while something is dragged or was just clicked. */
const BITE = 14
const DEEP = 120
const NONE: Sheet = { w: 0, h: 0, on: new Uint8Array() }

/** Whether the road at a place of the drawing shows in the last picture; null past its edge, or before there is one. */
export function shows(p: P2, z: number): boolean | null {
  const t = latest
  if (!t) return null
  const s = z > 8 ? t.above : t.below
  const [x, y] = [Math.round((p[0] * t.k + t.ox) * t.fine), Math.round((p[1] * t.k + t.oy) * t.fine)]
  return x < 0 || y < 0 || x >= s.w || y >= s.h ? null : s.on[y * s.w + x] === 1
}

/** How far it is drawn past the board on every side, so a drag moves into a city that is already there. */
const PAST = 560
/** Once it has been moved this far, the picture around the new place is drawn, while there is still some left of this one. */
const AHEAD = 220
/** What is drawn first, when there is nothing yet: the board and a little more. */
const FIRST = 40
/** How many canvases it is made of. */
const COLS = 3
const ROWS = 2
/** A picture has at most this many pixels, however large the window is. */
const MOST = 9e6
function face(): Face {
  const el = document.createElement('div')
  el.className = 'pt-panorama'
  Object.assign(el.style, { left: `${-PAST}px`, top: `${-PAST}px`, transformOrigin: `${PAST}px ${PAST}px` })
  const tiles = Array.from({ length: COLS * ROWS }, () => el.appendChild(document.createElement('canvas')))
  return { el, tiles, key: '', place: '', side: '', view: HOME, traffic: null }
}
/** The sheets that say where a road can be seen are coarser than the picture: nobody sees them. */
const FINE = 0.5

export function Sprawl({ cam, view: now, box, more, away, plots, drive }: { cam: Camera; view: View; /** The drawing's own frame, which the SVG over it fits into the board. */ box: { x: number; y: number; w: number; h: number }; more: boolean; /** Out of sight for the frames of a turn, which would each draw all of it. */ away: boolean; /** How many workspaces have a plot. */ plots: number; /** Whether cars drive here. */ drive: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const cars = useRef<HTMLCanvasElement>(null)
  const { look: theme } = useContext(Moves)
  /** The board, and one of the picture's tiles, in CSS pixels. */
  const [size, setSize] = useState({ bw: 0, bh: 0, tw: 0, th: 0 })
  const [traffic, setTraffic] = useState<Traffic | null>(null)
  const [ready, setReady] = useState(false)
  /** What of the city the picture shows; the board may already show another part. */
  const [view, setView] = useState(now)
  const [dx, dy] = [now.x - view.x, now.y - view.y]
  /** A picture is being drawn, and how many have been finished. */
  const drawing = useRef(false)
  const [round, setRound] = useState(0)
  useEffect(() => {
    if (now === view) return
    // Close by, the picture has what the board shows. Further, the next one starts at once, but one at a time.
    if (now.z === view.z && (drawing.current || Math.max(Math.abs(dx), Math.abs(dy)) < AHEAD)) return
    const id = setTimeout(() => setView(now), now.z === view.z ? 0 : 130)
    return () => clearTimeout(id)
  }, [now, view, dx, dy, round])
  // The picture on the board can be older than the one being drawn. It is put in its place here, not by React, so that it
  // moves in the same frame as it is swapped. There are two: the next one is drawn out of sight, then they change places.
  const host = useRef<HTMLDivElement>(null)
  const faces = useRef<Face[]>([])
  const here = useRef<Face | null>(null)
  const road = useRef<HTMLDivElement>(null)
  const area = useRef(size)
  useLayoutEffect(() => {
    area.current = size
  }, [size])
  const put = useCallback(() => {
    const from = here.current?.view
    if (!from) return
    const zoom = at.current.z / from.z
    const lay = (el: HTMLElement | null | undefined, v: View, k: number) => el && (el.style.transform = `translate(${at.current.x - v.x * k}px, ${at.current.y - v.y * k}px) scale(${k})`)
    for (const el of [here.current?.el, road.current]) lay(el, from, zoom)
    // Pulled past its edge before the next one is done: the small one lies under it.
    const { bw, bh, tw, th } = area.current
    const [x, y] = [at.current.x - (from.x + PAST) * zoom, at.current.y - (from.y + PAST) * zoom]
    const short = x > 0 || y > 0 || x + tw * COLS * zoom < bw || y + th * ROWS * zoom < bh
    if (!half || half === here.current || half.place !== here.current?.place) return
    if (short && host.current) {
      if (host.current.firstChild !== half.el) host.current.prepend(half.el)
      lay(half.el, half.view, at.current.z / half.view.z)
    }
    half.el.style.opacity = short ? '1' : '0'
  }, [])
  const at = useRef(now)
  useLayoutEffect(() => {
    at.current = now
    put()
  }, [now, put])
  // A side of the city keeps its shapes, so moving the Map only draws them again.
  const made = useMemo(() => ({ cam, parts: new Map<string, Part[]>(), heights: new Map<string, Map<number, number>>(), coils: new Map<string, { of: Spiral; road: Piece[] }>() }), [cam])
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const [bw, bh] = [el.clientWidth, el.clientHeight]
      // Whole in every scale the picture is drawn at, so no seam shows between two tiles.
      const tile = (n: number, by: number) => Math.ceil((n + PAST * 2) / by / 4) * 4
      setSize((s) => (s.bw === bw && s.bh === bh ? s : { bw, bh, tw: tile(bw, COLS), th: tile(bh, ROWS) }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const el = ref.current
    const { bw, bh, tw, th } = size
    const [w, h] = [tw * COLS, th * ROWS]
    if (!el || !bw || !bh || away) return
    let again: ReturnType<typeof setTimeout> | undefined
    let later: ReturnType<typeof setTimeout> | undefined
    let raf = requestAnimationFrame(function paint() {
      const css = getComputedStyle(el)
      const of = (n: string) => css.getPropertyValue(n).trim()
      // The colors can land after the first frame.
      if (!of('--bg') || !of('--neon-0')) return void (again = setTimeout(paint, 80))
      // The city is dim and far: finer pixels than this only cost time.
      const sharp = [1.5, 1.25].find((n) => n <= (window.devicePixelRatio || 1) && w * h * n * n <= MOST) ?? 1
      /** Puts a picture on the board. */
      const show = (f: Face) => {
        if (f.el.parentNode !== host.current) host.current?.append(f.el)
        for (const x of [...faces.current, kept, half]) if (x && x !== f) x.el.style.opacity = '0'
        f.el.style.opacity = '1'
        here.current = f
        put()
        setReady(true)
      }
      const keyOf = (v: View, d: number) => [tw * d, th * d, theme, of('--bg'), of('--line'), cam.theta, cam.scale, v.x, v.y, v.z, box.y, box.h, plots, drive].join()
      const small: View = { z: HALVED, x: (bw / 2) * (1 - HALVED), y: (bh / 2) * (1 - HALVED) }
      /** Draws the half one once the Map has been left alone for a moment. */
      const stock = () => {
        if (half?.key !== keyOf(small, 1)) later = setTimeout(() => make(small, true), 700)
      }
      const make = (view: View, spare: boolean) => {
        const dpr = spare ? 1 : sharp
        const [pw, ph] = [tw * dpr, th * dpr]
        const place = [theme, cam.theta, cam.scale].join()
        const side = `${place},${view.z}`
        const fit = Math.min(bw / box.w, bh / box.h)
        const k = fit * view.z
        const ox = PAST + view.x + ((bw - box.w * fit) / 2 - box.x * fit) * view.z
        const oy = PAST + view.y + ((bh - box.h * fit) / 2 - box.y * fit) * view.z
        const key = keyOf(view, dpr)
        if (kept?.key === key) {
          setTraffic((latest = kept.traffic))
          show(kept)
          setRound((n) => n + 1)
          return stock()
        }
        if (spare && half?.key === key) return
        if (!spare && view.z < 0.8 && half?.key === keyOf(small, 1) && (here.current?.view.z ?? 1) > 0.8) show(half)
        // Where each road can be seen, so a car goes behind what stands before its road. One sheet for the roads below the
        // workspaces and one for those above, since the upper ones cross over the lower.
        const [below, above] = [0, 1].map(() => {
          const c = document.createElement('canvas')
          ;[c.width, c.height] = drive ? [Math.ceil(w * FINE), Math.ceil(h * FINE)] : [1, 1]
          const m = c.getContext('2d', { willReadFrequently: true })
          m?.setTransform(k * FINE, 0, 0, k * FINE, ox * FINE, oy * FINE)
          return { m }
        })
        /** On while the sheets are made and nothing is painted. */
        let masking = false
        const hide = (d: Path2D) => {
          if (!masking) return
          for (const { m } of [below, above]) {
            if (!m) continue
            m.globalCompositeOperation = 'destination-out'
            m.fill(d)
          }
        }
        const [sin, cos] = [Math.sin(cam.theta), Math.cos(cam.theta)]
        // The city under the four corners of the board, and what stands up into it from below.
        const part = (rim: number) => ({ x0: (rim - ox) / k, x1: (w - rim - ox) / k, y0: (rim - oy) / k, y1: (h - rim - oy) / k })
        const whole = part(0)
        /** Of this side there is nothing yet: what the board shows comes first, then all of it. */
        const early = !spare && here.current?.side !== side && !(here.current?.place === place && (here.current === half || here.current.view.z >= view.z))
        if (!spare) drawing.current = true
        const draw = (see: typeof whole, last: boolean) => {
          let next = faces.current.find((f) => f !== here.current && f !== kept && f !== half)
          if (!next) faces.current.push((next = face()))
          const mine = next
          Object.assign(next, { key, place, side, view, traffic: null })
          next.el.style.opacity = '0'
          if (next.el.parentNode !== host.current) host.current?.append(next.el)
          const blank = document.createElement('canvas').getContext('2d')
          if (!blank) return
          /** What is being painted on. */
          let g = blank
          const land = [[see.x0, see.y0 - 110], [see.x1, see.y0 - 110], [see.x1, see.y1 + 130], [see.x0, see.y1 + 130]].map(([px, py]): P2 => {
            const [u, v] = [(px - cam.cx) / cam.scale, (py - cam.cy) / (cam.scale * cam.tilt)]
            return [u * cos + v * sin, v * cos - u * sin]
          })
          const range = (n: 0 | 1) => [Math.floor(Math.min(...land.map((p) => p[n])) / PITCH), Math.ceil(Math.max(...land.map((p) => p[n])) / PITCH)]
          const [[i0, i1], [j0, j1]] = [range(0), range(1)]
          const [bg, edge, lit, core] = [of('--bg'), of('--line'), of('--mark'), of('--core')]
          const neon = [of('--neon-0'), of('--neon-1'), of('--neon-2')]
          const mix = (a: string, n: number, b: string) => `color-mix(in srgb, ${a} ${n}%, ${b})`
          const slab = mix(edge, 7, bg)
          // Walls and roofs in the building's own color, and the ledges that shine.
          const [walls, tops] = [10, 22].map((n) => [...neon, edge].map((c) => mix(c, n, bg)))
          const lamps = neon.map((c) => mix(c, 58, bg))
          const [tar, laneInk] = [of('--tar'), of('--lane')]
          const cool = mix(neon[1], 70, core)
          const inView = ([x, y]: P2, pad: number, down = pad) => x > see.x0 - pad && x < see.x1 + pad && y > see.y0 - down && y < see.y1 + 130
          // Seen from very far, plain blocks with their lights are enough.
          const simple = k < 0.34
          const items: Item[] = []
          const front = (x: number, y: number) => {
            const near = depth(cam, x, y) - edgeAt(x * cos - y * sin, sin, cos)
            return Number.isFinite(near) ? near > -0.2 : depth(cam, x, y) > 0
          }
          /** Deeper is darker. */
          const deep = (z: number) => Math.max(0.35, 1 + Math.min(0, z) / 210)
          const cliff = (base: P2[], top: number, a: number, seed: number, rock = false) => {
            for (const [p, q] of wallsOf(cam, base)) {
              const [a0, b0] = [project(cam, ...p, top), project(cam, ...q, top)]
              const face = shapeOf([[a0, b0, [b0[0], b0[1] + DEEP], [a0[0], a0[1] + DEEP]]])
              const y = Math.min(a0[1], b0[1])
              const dark = g.createLinearGradient(0, y, 0, y + DEEP * 1.1)
              dark.addColorStop(0, mix(edge, rock ? 30 : 13, bg))
              dark.addColorStop(1, bg)
              g.globalAlpha = 1
              g.fillStyle = dark
              g.fill(face)
              hide(face)
              if (simple) continue
              // Floors, and rooms with somebody in them, fewer the deeper.
              const len = b0[0] - a0[0]
              const at = (t: number, down: number): P2 => [a0[0] + len * t, a0[1] + (b0[1] - a0[1]) * t + down]
              g.strokeStyle = edge
              g.lineWidth = rock ? 0.9 : 0.6
              for (let d = 9; d < DEEP * 0.7; d += 18) {
                g.globalAlpha = a * (rock ? 1 : 0.5) * (1 - d / DEEP)
                g.stroke(shapeOf([[at(0, d), at(1, d)]], false))
              }
              for (const [ink, share] of [[lit, 0.17], [cool, 0.06]] as const) {
                g.fillStyle = ink
                for (let r = 0; r < 9; r++) {
                  g.globalAlpha = a * 1.1 * (1 - r / 10)
                  for (let n = 0; n < len / 5 - 1; n++) {
                    if (noise(seed * 7 + n, r * 5 + (ink === lit ? 1 : 2)) > share) continue
                    const [x, y0] = at((n + 0.6) / (len / 5), 4 + r * 9)
                    g.fillRect(x, y0, 2.4, 3)
                  }
                }
              }
            }
          }
          const road = (p: Piece, a: number, high: boolean) => {
            const deck = shapeOf([p.deck])
            const sides = shapeOf(p.edge)
            g.globalAlpha = 1
            // Its own color, so a road never reads as a building; paler the farther it is.
            const share = Math.min(1, 0.3 + a * 0.95)
            g.fillStyle = mix(laneInk, Math.round(42 * share), bg)
            g.fill(sides)
            g.fillStyle = mix(tar, Math.round(100 * share), bg)
            g.fill(deck)
            hide(sides)
            hide(deck)
            const { m } = high ? above : below
            if (m && masking) {
              m.globalCompositeOperation = 'source-over'
              m.fill(deck)
            }
            g.strokeStyle = laneInk
            g.lineWidth = high ? 1.1 : 0.9
            g.globalAlpha = Math.min(1, a * (high ? 1.5 : 1.25))
            g.stroke(shapeOf(p.rails, false))
          }
          const pillar = (x: number, y: number, z: number, a: number) => {
            const [px, py] = project(cam, x, y, z - 4)
            const dark = g.createLinearGradient(0, py, 0, py + 84)
            dark.addColorStop(0, mix(laneInk, 34, bg))
            dark.addColorStop(1, 'transparent')
            g.globalAlpha = Math.min(1, a * 1.4)
            g.fillStyle = dark
            g.fillRect(px - 1.7, py, 3.4, 84)
          }

          // ---- streets, piece by piece: between two corners, and the corner itself
          const lines: Street[] = []
          for (const turned of [false, true]) {
            const [a0, a1, b0, b1] = turned ? [j0 - 1, j1, i0, i1] : [i0 - 1, i1, j0, j1]
            for (let a = a0; a <= a1; a++) {
              const s = street(turned, a)
              const id = `${turned}${a}`
              let heights = made.heights.get(id)
              if (!heights) made.heights.set(id, (heights = new Map()))
              const z = (u: number) => heightAt(cam, s, u, heights)
              lines.push(s)
              const mine = Math.abs(s.at) < HALF
              for (let b = b0; b <= b1 + 1; b++) {
                for (const cross of [true, false]) {
                  const [u0, u1] = cross ? [node(b) - 0.55, node(b) + 0.55] : [node(b) + 0.55, node(b + 1) - 0.55]
                  const mid = (u0 + u1) / 2
                  // Terrain.tsx draws what runs among the workspaces, and the expressway's way down in front of them.
                  if (mine && Math.abs(mid) < HALF) continue
                  const [x, y] = turned ? [mid, s.at] : [s.at, mid]
                  if (a === 0 && !turned && Math.abs(mid) < HALF + 7 && front(x, y)) continue
                  if (more && a === -1 && mid > HALF && mid < HALF + 7) continue
                  const up = z(mid)
                  const spot = project(cam, x, y, up)
                if (!inView(spot, 120)) continue
                  const r = Math.max(Math.abs(x), Math.abs(y))
                  const alpha = Math.min(0.75, faint(r) * 1.25) * deep(up)
                  const high = up > 8
                  items.push({ near: depth(cam, x, y), z: up, front: front(x, y), at: spot, pad: 120, down: 120, paint: () => {
                    if (!cross && up > -24 && !simple) pillar(x, y, up, alpha)
                    road(along(cam, s, u0, u1, z), alpha, high)
                  } })
                }
              }
            }
          }
          // ---- blocks: the rock they stand on, and their buildings
          const spirals: Spiral[] = []
          for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
            const at: P2 = [i * PITCH, j * PITCH]
            const low = floorOf(i, j)
            const spot = project(cam, ...at, low)
            if (Math.max(Math.abs(i), Math.abs(j)) < 2 || !inView(spot, 100, 190)) continue
            const r = Math.max(Math.abs(at[0]), Math.abs(at[1]))
            const a = faint(r) * deep(low)
            const isFront = front(...at)
            if (spiralAt(i, j, more)) {
              const id = `${i},${j}`
              let c = made.coils.get(id)
              if (!c) {
                const of = spiral(cam, i, j)
                made.coils.set(id, (c = { of, road: coil(cam, of) }))
              }
              const { of, road: all } = c
              spirals.push(of)
              items.push({ near: depth(cam, ...at), z: low, front: isFront, at: spot, pad: 100, down: 190, paint: () => {
                pillar(...at, of.z0 + of.turns * 34 - 8, a * 1.3)
                for (const p of all) road(p, Math.min(0.8, a * (simple ? 0.8 : 1.5)), false)
              } })
              continue
            }
            const list = blockAt(i, j, more).sort((m, n) => depth(cam, ...m.at) - depth(cam, ...n.at))
            if (!list.length) continue
            items.push({ near: depth(cam, ...at), z: low, front: isFront, at: spot, pad: 100, down: 190, paint: () => {
              const base: P2[] = [[at[0] - 3, at[1] - 3], [at[0] + 3, at[1] - 3], [at[0] + 3, at[1] + 3], [at[0] - 3, at[1] + 3]]
              cliff(base, low, a, i * 13 + j)
              const top = shapeOf([base.map(([x, y]) => project(cam, x, y, low))])
              g.globalAlpha = 1
              g.fillStyle = slab
              g.fill(top)
              hide(top)
              g.globalAlpha = a * 0.8
              g.strokeStyle = edge
              g.lineWidth = 0.8
              g.stroke(top)
              for (const b of list) building(b, low)
            } })
          }
          const building = (b: Far, low: number) => {
            const id = `${b.at} ${simple}`
            let parts = made.parts.get(id)
            if (!parts) {
              // Nothing in front may stand before a workspace: it is only as high as its distance allows.
              const z = Math.max(5, Math.min(b.z * 1.1 - low * 0.55, headroom(cam, ...b.at, b.w * 0.8) - low))
              const site = { look: b.look, seed: b.seed, at: b.at, w: b.w, d: b.w, turn: 0 }
              const own = { ...cam, cy: cam.cy - low }
              parts = facesOf(own, site, simple ? [{ x: 0, y: 0, w: b.w * 0.8, d: b.w * 0.8, n: 4, turn: 0, z0: 0, z1: z, top: 1, slant: 0, skin: 'glass' }] : raise(b.look, b.w, b.w, z, b.w * cam.scale, b.seed).mods).map((m, n): Part => {
                const part: Part = { walls: shapeOf([...m.front, ...m.side]), roof: shapeOf([m.roof]), light: m.light, warm: null, cool: null }
                // A few rooms where somebody is up.
                m.front.concat(m.side).forEach((q, f) => {
                  const [p0, p1, , p3] = q
                  const [len, high] = [Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), p0[1] - p3[1]]
                  if (len < 7 || high < 9) return
                  const to = (part[(b.seed + n + f) % 4 ? 'warm' : 'cool'] ??= new Path2D())
                  for (let c = 0; c < len / 5 - 1; c++)
                    for (let s = 0; s < high / 6 - 1; s++) {
                      if (noise(b.seed + n * 7 + c, s * 3 + f) > 0.3) continue
                      const t = (c + 0.7) / (len / 5)
                      to.rect(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t - s * 6 - 6, 2.4, 2.7)
                    }
                })
                return part
              })
              made.parts.set(id, parts)
            }
            // From far away the lines are finer, so they are drawn a little brighter.
            const a = dim(b.r) * Math.max(0.72, deep(low))
            const tone = b.seed % 4 ? neon[b.seed % 3] : edge
            const [face, top] = [walls[b.seed % 4 ? b.seed % 3 : 3], tops[b.seed % 4 ? b.seed % 3 : 3]]
            for (const m of parts) {
              g.globalAlpha = 1
              g.fillStyle = m.light ? lamps[b.seed % 3] : face
              g.fill(m.walls)
              g.fillStyle = top
              g.fill(m.roof)
              hide(m.walls)
              hide(m.roof)
              g.globalAlpha = a
              g.lineWidth = 0.75
              g.strokeStyle = tone
              g.stroke(m.walls)
              g.stroke(m.roof)
              g.globalAlpha = Math.min(1, a * 1.25)
              if (m.warm) {
                g.fillStyle = lit
                g.fill(m.warm)
              }
              if (m.cool) {
                g.fillStyle = cool
                g.fill(m.cool)
              }
            }
          }
          items.sort((a, b) => Number(a.front) - Number(b.front) || a.near - b.near || a.z - b.z)
          const first = items.findIndex((m) => m.front)
          const all: { of: Item | null; paint: () => void }[] = items.map((m) => ({ of: m, paint: m.paint }))
          all.splice(first < 0 ? all.length : first, 0, ...rocks(cam, plots).map((m) => ({ of: null, paint: () => cliff(m.base, m.top, 0.72, m.seed, true) })))
          // One canvas after the other, each with only what reaches into it.
          const jobs = next.tiles.flatMap((c, n) => {
            const [col, row] = [n % COLS, Math.floor(n / COLS)]
            const [x0, x1, y0, y1] = [(col * tw - ox) / k, ((col + 1) * tw - ox) / k, (row * th - oy) / k, ((row + 1) * th - oy) / k]
            const start = () => {
              Object.assign(c, { width: pw, height: ph })
              Object.assign(c.style, { width: `${tw}px`, height: `${th}px`, left: `${col * tw}px`, top: `${row * th}px` })
              g = c.getContext('2d') ?? blank
              g.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox - col * pw, dpr * oy - row * ph)
              g.lineJoin = 'round'
            }
            const reaches = ({ at: [x, y], pad, down }: Item) => x > x0 - pad && x < x1 + pad && y > y0 - down && y < y1 + 130
            return [start, ...all.filter((m) => !m.of || reaches(m.of)).map((m) => m.paint)]
          })
          // Nothing drives: nothing asks where the roads can be seen.
          if (drive && last && !spare) jobs.push(() => ((g = blank), (masking = true)), ...all.map((m) => m.paint))
          // A few at a time, so nothing waits for the city: the old picture stays until the new one is done.
          let done = 0
          const slice = () => {
            const t0 = performance.now()
            for (let n = 0, most = atWork() ? BITE : SLICE; n < most && done < jobs.length && performance.now() - t0 < 6; n++) jobs[done++]()
            if (done < jobs.length) return void (raf = requestAnimationFrame(slice))
            if (spare) return void (half = mine, faces.current = faces.current.filter((f) => f !== mine), mine.el.remove())
            show(next)
            if (last) finish()
            else raf = requestAnimationFrame(() => draw(whole, true))
          }
          const finish = () => {
            drawing.current = false
            // What isn't seen costs nothing.
            for (const f of faces.current) {
              if (f === here.current) continue
              f.el.remove()
              if (f === kept || f === half) continue
              for (const c of f.tiles) c.width = c.height = 0
            }
            for (const f of [kept, half]) if (f && f !== here.current) f.el.remove()
            stock()
            setRound((n) => n + 1)
            setTraffic(null)
            if (view.x === 0 && view.y === 0 && view.z === 1) kept = mine
            latest = null
            if (!drive) return
            // Its cars come a moment later.
            again = setTimeout(() => {
              const seen: Traffic = { cam, fine: FINE, k, ox, oy, see, lines, spirals, more, heights: made.heights, below: below.m ? read(below.m) : NONE, above: above.m ? read(above.m) : NONE, simple }
              mine.traffic = latest = seen
              setTraffic(seen)
            }, 60)
          }
          slice()
        }
        draw(early ? part(PAST - FIRST) : whole, !early)
      }
      make(view, false)
    })
    return () => (cancelAnimationFrame(raf), clearTimeout(again), clearTimeout(later), void (drawing.current = false))
  }, [made, size, view.x, view.y, view.z, box.x, box.y, box.w, box.h, more, away, theme, plots, drive]) // eslint-disable-line react-hooks/exhaustive-deps
  useCars(cars, away || !drive ? null : traffic, size.bw, size.bh, PAST)
  return (
    <div ref={ref} className="pt-beyond" data-off={away || !ready || undefined} aria-hidden>
      <div ref={host} />
      {drive && (
        <div ref={road} className="pt-panorama" style={{ inset: 0, transformOrigin: '0 0' }}>
          <canvas ref={cars} style={{ inset: 0, width: '100%', height: '100%' }} />
        </div>
      )}
    </div>
  )
}
