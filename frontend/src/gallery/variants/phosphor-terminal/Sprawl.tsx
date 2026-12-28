// The city beyond the workspaces (0.19): it goes on for as far as the Map is moved or zoomed out, block after block, and gets
// dimmer the farther it is, so the workspaces stay the brightest thing on the Map. It has no ground: blocks stand at heights of
// their own on walls that go down into the dark, with roads between them on many levels (roads.ts). Scenery only: everything
// comes from its corner's own number, so it always looks the same. A canvas under the city, drawn when something changes, and
// a second one over it for the cars.

import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { View } from '../../kit/drag'
import { Moves } from '../../kit/motion'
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
/** How bright a building `r` cells from the middle is. It never quite goes out. */
export const dim = (r: number) => 0.1 + 0.52 * Math.exp(-Math.max(0, r - HALF) / 17)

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
type Item = { near: number; z: number; front: boolean; paint: () => void }

/** The last picture, so coming back to the Map shows it at once instead of drawing the city again. */
let kept: { key: string; picture: HTMLCanvasElement; traffic: Traffic | null } | null = null
/** Where the next picture is drawn; the finished one is kept on it. */
let desk: HTMLCanvasElement | null = null
/** How many blocks and roads one frame draws. */
const SLICE = 26
const DEEP = 120
const NONE: Sheet = { w: 0, h: 0, on: new Uint8Array() }

/** Whether the road at a place of the drawing shows in the last picture; null past its edge, or before there is one. */
export function shows(p: P2, z: number): boolean | null {
  const t = kept?.traffic
  if (!t) return null
  const s = z > 8 ? t.above : t.below
  const [x, y] = [Math.round((p[0] * t.k + t.ox) * t.fine), Math.round((p[1] * t.k + t.oy) * t.fine)]
  return x < 0 || y < 0 || x >= s.w || y >= s.h ? null : s.on[y * s.w + x] === 1
}

/** How far it is drawn past the board on every side: a drag moves the picture, and it is drawn again once the hand rests. */
const PAST = 160
/** The sheets that say where a road can be seen are coarser than the picture: nobody sees them. */
const FINE = 0.5

export function Sprawl({ cam, view: now, box, more, away, plots, drive }: { cam: Camera; view: View; /** The drawing's own frame, which the SVG over it fits into the board. */ box: { x: number; y: number; w: number; h: number }; more: boolean; /** Out of sight for the frames of a turn, which would each draw all of it. */ away: boolean; /** How many workspaces have a plot. */ plots: number; /** Whether cars drive here. */ drive: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const cars = useRef<HTMLCanvasElement>(null)
  const { look: theme } = useContext(Moves)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [traffic, setTraffic] = useState<Traffic | null>(null)
  const [ready, setReady] = useState(false)
  /** What of the city the picture shows; the board may already show another part. */
  const [view, setView] = useState(now)
  const [dx, dy] = [now.x - view.x, now.y - view.y]
  useEffect(() => {
    if (now === view) return
    const out = now.z === view.z && Math.max(Math.abs(dx), Math.abs(dy)) > PAST
    const id = setTimeout(() => setView(now), out ? 0 : 130)
    return () => clearTimeout(id)
  }, [now, view, dx, dy])
  // The picture on the board can be older than the one being drawn. It is put in its place here, not by React, so that it
  // moves in the same frame as it is swapped.
  const frame = useRef<HTMLDivElement>(null)
  const shown = useRef(now)
  const put = useCallback(() => {
    const zoom = at.current.z / shown.current.z
    if (frame.current) frame.current.style.transform = `translate(${at.current.x - shown.current.x * zoom}px, ${at.current.y - shown.current.y * zoom}px) scale(${zoom})`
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
    const ro = new ResizeObserver(() => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight })))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const el = ref.current
    const { w, h } = size
    // The board is the middle of the picture.
    const [bw, bh] = [w - PAST * 2, h - PAST * 2]
    if (!el || !w || !h || away) return
    let again: ReturnType<typeof setTimeout> | undefined
    let raf = requestAnimationFrame(function paint() {
      const css = getComputedStyle(el)
      const of = (n: string) => css.getPropertyValue(n).trim()
      // The colors can land after the first frame.
      if (!of('--bg') || !of('--neon-0')) return void (again = setTimeout(paint, 80))
      // The city is dim and far: finer pixels than this only cost time.
      const dpr = Math.min(1.5, window.devicePixelRatio || 1)
      const [cw, ch] = [Math.ceil(w * dpr), Math.ceil(h * dpr)]
      /** Puts a finished picture on the board. */
      const swap = (from: HTMLCanvasElement) => {
        const on = el.getContext('2d')
        if (el.width !== cw) el.width = cw
        if (el.height !== ch) el.height = ch
        on?.clearRect(0, 0, cw, ch)
        on?.drawImage(from, 0, 0)
        shown.current = view
        put()
        setReady(true)
      }
      const fit = Math.min(bw / box.w, bh / box.h)
      const k = fit * view.z
      const ox = PAST + view.x + ((bw - box.w * fit) / 2 - box.x * fit) * view.z
      const oy = PAST + view.y + ((bh - box.h * fit) / 2 - box.y * fit) * view.z
      const key = [cw, ch, theme, of('--bg'), of('--line'), cam.theta, cam.scale, view.x, view.y, view.z, box.y, box.h, plots, drive].join()
      if (kept?.key === key) return (swap(kept.picture), setTraffic(kept.traffic))
      kept = null
      desk ??= document.createElement('canvas')
      ;[desk.width, desk.height] = [cw, ch]
      const picture = desk
      const g = picture.getContext('2d')
      if (!g) return
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy)
      // Where each road can be seen, so a car goes behind what stands before its road. One sheet for the roads below the
      // workspaces and one for those above, since the upper ones cross over the lower.
      const [below, above] = [0, 1].map(() => {
        const c = document.createElement('canvas')
        ;[c.width, c.height] = drive ? [Math.ceil(w * FINE), Math.ceil(h * FINE)] : [1, 1]
        const m = c.getContext('2d', { willReadFrequently: true })
        m?.setTransform(k * FINE, 0, 0, k * FINE, ox * FINE, oy * FINE)
        return { m }
      })
      const hide = (d: Path2D) => {
        // Nothing drives, so nothing asks where the roads can be seen.
        if (!drive) return
        for (const { m } of [below, above]) {
          if (!m) continue
          m.globalCompositeOperation = 'destination-out'
          m.fill(d)
        }
      }
      const [sin, cos] = [Math.sin(cam.theta), Math.cos(cam.theta)]
      // The city under the four corners of the board, and what stands up into it from below.
      const see = { x0: -ox / k, x1: (w - ox) / k, y0: -oy / k, y1: (h - oy) / k }
      const land = [[see.x0, see.y0 - 110], [see.x1, see.y0 - 110], [see.x1, see.y1 + 130], [see.x0, see.y1 + 130]].map(([px, py]): P2 => {
        const [u, v] = [(px - cam.cx) / cam.scale, (py - cam.cy) / (cam.scale * cam.tilt)]
        return [u * cos + v * sin, v * cos - u * sin]
      })
      const range = (n: 0 | 1) => [Math.floor(Math.min(...land.map((p) => p[n])) / PITCH), Math.ceil(Math.max(...land.map((p) => p[n])) / PITCH)]
      const [[i0, i1], [j0, j1]] = [range(0), range(1)]
      const [bg, edge, lit, core] = [of('--bg'), of('--line'), of('--mark'), of('--core')]
      const neon = [of('--neon-0'), of('--neon-1'), of('--neon-2')]
      const mix = (a: string, n: number, b: string) => `color-mix(in srgb, ${a} ${n}%, ${b})`
      const [wall, roofs, slab] = [mix(edge, 9, bg), mix(edge, 20, bg), mix(edge, 7, bg)]
      const [tar, laneInk] = [of('--tar'), of('--lane')]
      const cool = mix(neon[1], 70, core)
      const inView = ([x, y]: P2, pad: number, down = pad) => x > see.x0 - pad && x < see.x1 + pad && y > see.y0 - down && y < see.y1 + 130
      const simple = k < 0.62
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
        if (m && drive) {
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
              if (!inView(project(cam, x, y, up), 120)) continue
              const r = Math.max(Math.abs(x), Math.abs(y))
              const alpha = Math.min(0.75, dim(r) * 1.25) * deep(up)
              const high = up > 8
              items.push({ near: depth(cam, x, y), z: up, front: front(x, y), paint: () => {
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
        if (Math.max(Math.abs(i), Math.abs(j)) < 2 || !inView(project(cam, ...at, low), 100, 190)) continue
        const r = Math.max(Math.abs(at[0]), Math.abs(at[1]))
        const a = (simple ? Math.min(0.7, dim(r) * 1.7) : dim(r)) * deep(low)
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
          items.push({ near: depth(cam, ...at), z: low, front: isFront, paint: () => {
            pillar(...at, of.z0 + of.turns * 34 - 8, a * 1.3)
            for (const p of all) road(p, Math.min(0.8, a * (simple ? 0.8 : 1.5)), false)
          } })
          continue
        }
        const list = blockAt(i, j, more).sort((m, n) => depth(cam, ...m.at) - depth(cam, ...n.at))
        if (!list.length) continue
        items.push({ near: depth(cam, ...at), z: low, front: isFront, paint: () => {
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
        const id = `${b.at}`
        let parts = simple ? undefined : made.parts.get(id)
        if (!parts) {
          // Nothing in front may stand before a workspace: it is only as high as its distance allows.
          const z = Math.max(5, Math.min(b.z * 1.1 - low * 0.55, headroom(cam, ...b.at, b.w * 0.8) - low))
          const site = { look: b.look, seed: b.seed, at: b.at, w: b.w, d: b.w, turn: 0 }
          const own = { ...cam, cy: cam.cy - low }
          parts = facesOf(own, site, simple ? [{ x: 0, y: 0, w: b.w * 0.8, d: b.w * 0.8, n: 4, turn: 0, z0: 0, z1: z, top: 1, slant: 0, skin: 'glass' }] : raise(b.look, b.w, b.w, z, b.w * cam.scale, b.seed).mods).map((m, n): Part => {
            const part: Part = { walls: shapeOf([...m.front, ...m.side]), roof: shapeOf([m.roof]), light: m.light, warm: null, cool: null }
            // A few rooms where somebody is up.
            if (!simple) m.front.concat(m.side).forEach((q, f) => {
              const [p0, p1, , p3] = q
              const [len, high] = [Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), p0[1] - p3[1]]
              if (len < 7 || high < 9) return
              const to = (part[(b.seed + n + f) % 4 ? 'warm' : 'cool'] ??= new Path2D())
              for (let c = 0; c < len / 5 - 1; c++)
                for (let s = 0; s < high / 6 - 1; s++) {
                  if (noise(b.seed + n * 7 + c, s * 3 + f) > 0.15) continue
                  const t = (c + 0.7) / (len / 5)
                  to.rect(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t - s * 6 - 6, 2.4, 2.7)
                }
            })
            return part
          })
          if (!simple) made.parts.set(id, parts)
        }
        // From far away the lines are finer, so they are drawn a little brighter.
        const a = (simple ? Math.min(0.7, dim(b.r) * 1.7) : dim(b.r)) * deep(low)
        const tone = neon[b.seed % 3]
        for (const m of parts) {
          g.globalAlpha = 1
          g.fillStyle = wall
          g.fill(m.walls)
          g.fillStyle = roofs
          g.fill(m.roof)
          hide(m.walls)
          hide(m.roof)
          g.globalAlpha = a
          g.lineWidth = 0.75
          g.strokeStyle = (simple ? b.seed % 7 === 0 : m.light && b.seed % 2) ? tone : edge
          g.stroke(m.walls)
          g.stroke(m.roof)
          g.globalAlpha = a * 0.66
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
      g.lineJoin = 'round'
      items.sort((a, b) => Number(a.front) - Number(b.front) || a.near - b.near || a.z - b.z)
      const jobs = items.map((m) => m.paint)
      const first = items.findIndex((m) => m.front)
      jobs.splice(first < 0 ? jobs.length : first, 0, ...rocks(cam, plots).map((m) => () => cliff(m.base, m.top, 0.72, m.seed, true)))
      // A few at a time, so nothing waits for the city: the old picture stays until the new one is done.
      let done = 0
      const slice = () => {
        const t0 = performance.now()
        for (let n = 0; n < SLICE && done < jobs.length && performance.now() - t0 < 6; n++) jobs[done++]()
        if (done < jobs.length) return void (raf = requestAnimationFrame(slice))
        g.globalAlpha = 1
        swap(picture)
        setTraffic(null)
        if (!drive) return void (kept = { key, picture, traffic: null })
        // Its cars come a moment later.
        again = setTimeout(() => {
          const seen: Traffic = { cam, fine: FINE, k, ox, oy, see, lines, spirals, more, heights: made.heights, below: below.m ? read(below.m) : NONE, above: above.m ? read(above.m) : NONE, simple }
          kept = { key, picture, traffic: seen }
          setTraffic(seen)
        }, 60)
      }
      slice()
    })
    return () => (cancelAnimationFrame(raf), clearTimeout(again))
  }, [made, size, view.x, view.y, view.z, box.x, box.y, box.w, box.h, more, away, theme, plots, drive]) // eslint-disable-line react-hooks/exhaustive-deps
  useCars(cars, away || !drive ? null : traffic, size, PAST)
  return (
    <div ref={frame} className="pt-beyond" style={{ inset: -PAST, transformOrigin: `${PAST}px ${PAST}px` }} aria-hidden>
      <canvas ref={ref} className="pt-sprawl" data-off={away || !ready || undefined} />
      {drive && <canvas ref={cars} className="pt-sprawl" style={{ inset: PAST, width: `calc(100% - ${PAST * 2}px)`, height: `calc(100% - ${PAST * 2}px)` }} data-off={away || undefined} />}
    </div>
  )
}
