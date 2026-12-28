// Now and then something flies over the Map: a squad, an ambulance, a long car, freight (vehicles.ts). One at a time, in a lane
// over one of the roads: it turns with nothing but the road's ups and downs, and goes behind what stands before the road. It is
// a small flat picture in the theme's colors that the browser moves by itself, so it glides and costs next to nothing. None
// with Motion off.

import { useContext, useEffect, useRef } from 'react'
import { beat, Moves, useCalm, useHidden } from '../../kit/motion'
import { depth, project, type Camera, type P2 } from './iso'
import { HALF } from './city'
import { inside } from './Life'
import { PITCH, heightAt, onStreet, street } from './roads'
import { shows } from './Sprawl'
import { FLYERS, drawFlat, type Flyer } from './vehicles'

/** Who may come next, the city's own services a little more often than the rest. */
const WHO: Flyer[] = ['guard', 'medic', 'guard', 'medic', 'board', 'freight']
/** The roads it may follow: the expressway over the workspaces, and those around them when enough of them can be seen. */
const OVERPASS: [boolean, number] = [false, 0]
const ROADS: [boolean, number][] = [-4, -3, -2, 1, 2, 3].flatMap((a): [boolean, number][] => [[true, a], [false, a]])
const ENOUGH = 0.7
const LONG = 14
type Box = { x: number; y: number; w: number; h: number }
const FIRST_MS = 3500
const REST_MS = [28000, 48000]
/** How far out it starts, how many cells it does a second, and how high over its road it is. */
const OUT = 34
const PACE = 3.6
const OVER = 9
const STEP = 1

/** Something that stands in the city: how near it is, and its outline. */
export type Stand = { near: number; walls: P2[][] }
export type Flight = { who: Flyer; heading: number; ms: number; /** Where it is, step by step, and whether it can be seen there. */ way: { p: P2; seen: boolean }[] }
/** Whether a road past the workspaces shows at a place of the drawing; null where nothing is known (Sprawl.tsx). */
export type Shows = (p: P2, z: number) => boolean | null
/** The next flight, from three numbers between 0 and 1. It never sends the same one twice in a row. */
export function flight(cam: Camera, view: Box, stands: Stand[], shows: Shows, last: Flyer | null, [a, b, c]: number[]): Flight {
  const all = WHO.filter((w) => w !== last)
  const way = c < 0.5 ? 1 : -1
  const along = ([turned, n]: [boolean, number]) => {
    const s = street(turned, n)
    const heights = new Map<number, number>()
    // Counted where the Map is looked at, away from its edges.
    let [known, clear] = [0, 0]
    const steps = Array.from({ length: (OUT * 2) / STEP + 1 }, (_, i) => {
      const u = (i * STEP - OUT) * way
      const at = onStreet(s, u)
      const z = heightAt(cam, s, u, heights)
      const near = depth(cam, ...at)
      const p = project(cam, ...at, z + OVER)
      // Terrain.tsx draws the expressway among the workspaces and a block further; the canvas under it knows the rest.
      const own = Math.abs(s.at) < HALF && Math.abs(u) < HALF + PITCH
      const road = own ? true : shows(project(cam, ...at, z), z)
      const seen = road !== false && !stands.some((x) => x.near > near && x.walls.some((q) => inside(p, q)))
      if (p[0] > view.x + 20 && p[0] < view.x + view.w - 20 && p[1] > view.y + 40 && p[1] < view.y + view.h - 20) {
        known++
        if (seen) clear++
      }
      return { p, seen }
    })
    return { s, steps, good: clear >= LONG && clear >= known * ENOUGH }
  }
  const over = along(OVERPASS)
  const open = ROADS.map(along).filter((r) => r.good)
  // Every other flight or so takes the expressway.
  const { s, steps } = b < 0.45 || !open.length ? over : open[Math.floor(((b - 0.45) / 0.55) * open.length) % open.length]
  return { who: all[Math.floor(a * all.length) % all.length], heading: s.turned ? (way > 0 ? 0 : Math.PI) : (way * Math.PI) / 2, ms: ((OUT * 2) / PACE) * 1000, way: steps }
}

export function Sky({ cam, stands, view }: { cam: Camera; stands: Stand[]; view: Box }) {
  const ref = useRef<HTMLDivElement>(null)
  const { on, look } = useContext(Moves)
  const calm = useCalm()
  const hidden = useHidden()
  const { x, y, w: vw, h: vh } = view
  const now = useRef(stands)
  useEffect(() => {
    now.current = stands
  })
  useEffect(() => {
    const el = ref.current
    if (!el || !on || calm || hidden || typeof Path2D === 'undefined') return
    let last: Flyer | null = null
    let wait: ReturnType<typeof setTimeout>
    let land = () => {}
    const go = () => {
      const next = flight(cam, { x, y, w: vw, h: vh }, now.current, shows, last, [Math.random(), Math.random(), Math.random()])
      last = next.who
      const k = Math.min(el.clientWidth / vw, el.clientHeight / vh)
      const [ox, oy] = [(el.clientWidth - vw * k) / 2 - x * k, (el.clientHeight - vh * k) / 2 - y * k]
      const half = cam.scale * k * 1.5
      const c = document.createElement('canvas')
      const px = Math.min(2, window.devicePixelRatio || 1)
      c.width = c.height = Math.ceil(half * 2 * px)
      Object.assign(c.style, { width: `${half * 2}px`, height: `${half * 2}px` })
      const g = c.getContext('2d')
      if (!g || !k) return
      const css = getComputedStyle(el)
      const of = (n: string) => css.getPropertyValue(n).trim()
      let side: 0 | 1 = 0
      const paint = () => {
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, c.width, c.height)
        g.setTransform(px, 0, 0, px, c.width / 2, c.height / 2)
        drawFlat(g, { theta: cam.theta, scale: cam.scale * k, tilt: cam.tilt }, FLYERS[next.who], next.heading, of, side)
        side = side ? 0 : 1
      }
      paint()
      c.dataset.flyer = next.who
      el.append(c)
      const n = next.way.length - 1
      const move = c.animate(
        next.way.map(({ p, seen }, i) => ({ transform: `translate(${p[0] * k + ox - half}px, ${p[1] * k + oy - half}px)`, opacity: seen ? Math.min(1, i / 4, (n - i) / 4) : 0 })),
        { duration: next.ms, fill: 'both' },
      )
      // Its two lamps take turns, a little over once a second.
      const stop = beat(paint, 400)
      land = () => (stop(), move.cancel(), c.remove())
      move.onfinish = () => {
        land()
        wait = setTimeout(go, REST_MS[0] + Math.random() * (REST_MS[1] - REST_MS[0]))
      }
    }
    wait = setTimeout(go, FIRST_MS)
    return () => (clearTimeout(wait), land())
  }, [cam, x, y, vw, vh, on, calm, hidden, look])
  return <div ref={ref} className="pt-sky" aria-hidden />
}
