// The city beyond the workspaces (0.19): it goes on for as far as the Map is moved or zoomed out, block after block, and gets
// dimmer the farther it is, so the workspaces stay the brightest thing on the Map. Scenery only: every building comes from
// its block's own number, so the same corner always looks the same. A canvas under the city, drawn when something changes.

import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { View } from '../../kit/drag'
import { Moves } from '../../kit/motion'
import { HALF } from './city'
import { noise } from './cityDetail'
import { DESIGNS, raise, type Look } from './designs'
import { depth, project, type Camera, type P2 } from './iso'
import { facesOf } from './towers'

/** Blocks of 6 with streets of 1, as in the workspaces' own part of the city. */
const PITCH = 7
export type Far = { at: P2; w: number; z: number; look: Look; seed: number; r: number }

/** How near the viewer the workspaces' part reaches, on a line that runs `l` cells beside its middle. */
function edgeAt(l: number, sin: number, cos: number): number {
  const ends = [sin ? [(-HALF - l * cos) / sin, (HALF - l * cos) / sin] : [-99, 99], cos ? [(-HALF + l * sin) / cos, (HALF + l * sin) / cos] : [-99, 99]].map((e) => e.sort((a, b) => a - b))
  const [from, to] = [Math.max(ends[0][0], ends[1][0]), Math.min(ends[0][1], ends[1][1])]
  return from < to ? to : -Infinity
}

/** One block's buildings. Empty where a workspace has its plot. */
export function blockAt(i: number, j: number, more: boolean): Far[] {
  if (Math.abs(i) < 2 && Math.abs(j) < 2) return []
  if (more && ((i === 2 && (j === -1 || j === 0)) || (j === 2 && (i === -1 || i === 0)))) return []
  const roll = noise(i * 3 + 1, j * 5 + 2)
  // Now and then a square with nothing on it.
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

type Shape = { front: P2[][]; side: P2[][]; roof: P2[]; light: boolean }
const line = (g: CanvasRenderingContext2D, q: P2[], close = true) => {
  q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])))
  if (close) g.closePath()
}

/** The last picture, so coming back to the Map shows it at once instead of drawing the city again. */
let kept: { key: string; picture: HTMLCanvasElement } | null = null

export function Sprawl({ cam, view, box, more, away }: { cam: Camera; view: View; /** The drawing's own frame, which the SVG over it fits into the board. */ box: { x: number; y: number; w: number; h: number }; more: boolean; /** Out of sight for the frames of a turn, which would each draw all of it. */ away: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { look: theme } = useContext(Moves)
  const [size, setSize] = useState({ w: 0, h: 0 })
  // A side of the city keeps its shapes, so moving the Map only draws them again.
  const made = useMemo(() => ({ cam, shapes: new Map<string, Shape[]>() }), [cam])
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
    if (!el || !w || !h || away) return
    let again: ReturnType<typeof setTimeout> | undefined
    const raf = requestAnimationFrame(function paint() {
      const css = getComputedStyle(el)
      const of = (n: string) => css.getPropertyValue(n).trim()
      // The colors can land after the first frame.
      if (!of('--bg') || !of('--neon-0')) return void (again = setTimeout(paint, 80))
      const g = el.getContext('2d')
      if (!g) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const [cw, ch] = [Math.ceil(w * dpr), Math.ceil(h * dpr)]
      if (el.width !== cw) el.width = cw
      if (el.height !== ch) el.height = ch
      const fit = Math.min(w / box.w, h / box.h)
      const k = fit * view.z
      const ox = view.x + ((w - box.w * fit) / 2 - box.x * fit) * view.z
      const oy = view.y + ((h - box.h * fit) / 2 - box.y * fit) * view.z
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, cw, ch)
      const key = [cw, ch, theme, of('--bg'), of('--line'), cam.theta, cam.scale, view.x, view.y, view.z, box.y, box.h].join()
      if (kept?.key === key) return void g.drawImage(kept.picture, 0, 0)
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy)
      const [sin, cos] = [Math.sin(cam.theta), Math.cos(cam.theta)]
      // The ground under the four corners of the board, and a tower's height below it.
      const see = { x0: -ox / k, x1: (w - ox) / k, y0: -oy / k, y1: (h - oy) / k + 130 }
      const ground = [[see.x0, see.y0], [see.x1, see.y0], [see.x1, see.y1], [see.x0, see.y1]].map(([px, py]): P2 => {
        const [u, v] = [(px - cam.cx) / cam.scale, (py - cam.cy) / (cam.scale * cam.tilt)]
        return [u * cos + v * sin, v * cos - u * sin]
      })
      const range = (n: 0 | 1) => [Math.floor(Math.min(...ground.map((p) => p[n])) / PITCH), Math.ceil(Math.max(...ground.map((p) => p[n])) / PITCH)]
      const [[i0, i1], [j0, j1]] = [range(0), range(1)]
      const [bg, edge, lit, core] = [of('--bg'), of('--line'), of('--mark'), of('--core')]
      const neon = [of('--neon-0'), of('--neon-1'), of('--neon-2')]
      const wall = `color-mix(in srgb, ${edge} 9%, ${bg})`
      const roofs = `color-mix(in srgb, ${edge} 20%, ${bg})`
      const inView = ([x, y]: P2, pad: number) => x > see.x0 - pad && x < see.x1 + pad && y > see.y0 - pad && y < see.y1 + pad
      // Streets first: a line each, and lights along them in both directions.
      g.lineCap = 'round'
      for (const turned of [false, true]) {
        const [a0, a1, b0, b1] = turned ? [j0, j1, i0, i1] : [i0, i1, j0, j1]
        for (let a = a0; a <= a1; a++) {
          const at = a * PITCH + 3.5
          for (let b = b0; b <= b1; b++) {
            const [m, n] = [b * PITCH - 3.5, b * PITCH + 3.5]
            const r = Math.max(Math.abs(at), Math.abs(b * PITCH))
            if (r < HALF + 1) continue
            const p = (s: number, t: number) => project(cam, turned ? t : s, turned ? s : t)
            if (!inView(p(at, b * PITCH), 120)) continue
            g.globalAlpha = dim(r) * 0.75
            g.strokeStyle = edge
            g.lineWidth = 0.7
            g.beginPath()
            for (const o of [-0.5, 0.5]) line(g, [p(at + o, m), p(at + o, n)], false)
            g.stroke()
            if (noise(a * 5, b * 3 + (turned ? 9 : 0)) > 0.5) continue
            const from = m + noise(a, b) * 4
            g.globalAlpha = dim(r) * 1.1
            g.strokeStyle = neon[noise(b, a) > 0.5 ? 0 : 1]
            g.lineWidth = 1.3
            g.beginPath()
            line(g, [p(at + (noise(b, a) > 0.5 ? 0.22 : -0.22), from), p(at + (noise(b, a) > 0.5 ? 0.22 : -0.22), Math.min(n, from + 1.2 + noise(a, b + 4) * 2.6))], false)
            g.stroke()
          }
        }
      }
      const list: Far[] = []
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const b of blockAt(i, j, more)) if (inView(project(cam, ...b.at), 90)) list.push(b)
      list.sort((a, b) => depth(cam, ...a.at) - depth(cam, ...b.at))
      const simple = k < 0.62
      g.lineJoin = 'round'
      for (const b of list) {
        const key = `${b.at}`
        let shape = simple ? undefined : made.shapes.get(key)
        if (!shape) {
          // Nothing in front may stand before a workspace: it is only as high as its distance allows.
          const near = depth(cam, ...b.at) - edgeAt(b.at[0] * cos - b.at[1] * sin, sin, cos)
          const z = near > -b.w && Number.isFinite(near) ? Math.min(b.z, Math.max(5, (near - b.w * 0.8) * cam.scale * cam.tilt * 0.92)) : b.z
          const site = { look: b.look, seed: b.seed, at: b.at, w: b.w, d: b.w, turn: 0 }
          shape = facesOf(cam, site, simple ? [{ x: 0, y: 0, w: b.w * 0.8, d: b.w * 0.8, n: 4, turn: 0, z0: 0, z1: z, top: 1, slant: 0, skin: 'glass' }] : raise(b.look, b.w, b.w, z, b.w * cam.scale, b.seed).mods)
          if (!simple) made.shapes.set(key, shape)
        }
        // From far away the lines are finer, so they are drawn a little brighter.
        const a = simple ? Math.min(0.7, dim(b.r) * 1.7) : dim(b.r)
        const tone = neon[b.seed % 3]
        shape.forEach((m, n) => {
          g.globalAlpha = 1
          g.beginPath()
          m.front.forEach((q) => line(g, q))
          m.side.forEach((q) => line(g, q))
          g.fillStyle = wall
          g.fill()
          g.globalAlpha = a
          g.lineWidth = 0.75
          g.strokeStyle = (simple ? b.seed % 7 === 0 : m.light && b.seed % 2) ? tone : edge
          g.stroke()
          g.beginPath()
          line(g, m.roof)
          g.globalAlpha = 1
          g.fillStyle = roofs
          g.fill()
          g.globalAlpha = a
          g.stroke()
          if (simple) return
          // A few rooms where somebody is up.
          m.front.concat(m.side).forEach((q, f) => {
            const [p0, p1, , p3] = q
            const [len, high] = [Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), p0[1] - p3[1]]
            if (len < 7 || high < 9) return
            g.fillStyle = (b.seed + n + f) % 4 ? lit : `color-mix(in srgb, ${neon[1]} 70%, ${core})`
            g.globalAlpha = a * 0.62
            for (let c = 0; c < len / 5 - 1; c++)
              for (let s = 0; s < high / 6 - 1; s++) {
                if (noise(b.seed + n * 7 + c, s * 3 + f) > 0.13) continue
                const t = (c + 0.7) / (len / 5)
                g.fillRect(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t - s * 6 - 6, 2.4, 2.7)
              }
          })
        })
      }
      g.globalAlpha = 1
      const picture = kept?.picture ?? document.createElement('canvas')
      picture.width = cw
      picture.height = ch
      picture.getContext('2d')?.drawImage(el, 0, 0)
      kept = { key, picture }
    })
    return () => (cancelAnimationFrame(raf), clearTimeout(again))
  }, [made, size, view.x, view.y, view.z, box.x, box.y, box.w, box.h, more, away, theme]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="pt-sprawl" data-off={away || undefined} aria-hidden />
}
