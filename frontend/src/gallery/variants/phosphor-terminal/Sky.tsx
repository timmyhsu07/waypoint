// Now and then something flies over the Map: a squad, an ambulance, a long car, freight (vehicles.ts). One at a time, on a
// straight line high over the towers and under the boxes' names. It is a small picture that the browser moves by itself, so it
// glides and costs next to nothing; only its lights are drawn again. None with Motion off.

import { useContext, useEffect, useRef } from 'react'
import { beat, Moves, useCalm, useHidden } from '../../kit/motion'
import { project, type Camera, type P2 } from './iso'
import { FLYERS, drawModel, type Flyer } from './vehicles'

/** Who may come next, the city's own services a little more often than the rest. */
const WHO: Flyer[] = ['guard', 'medic', 'guard', 'medic', 'board', 'freight']
const FIRST_MS = 3500
const REST_MS = [13000, 24000]
/** How far out it starts, and how many cells it does a second. */
const OUT = 32
const PACE = 4.4
/** It is nearer than the city, so a little larger. */
const NEAR = 1.3

export type Flight = { who: Flyer; heading: number; from: P2; to: P2; ms: number }
/** The next flight, from four numbers between 0 and 1. It never sends the same one twice in a row. */
export function flight(cam: Camera, last: Flyer | null, [a, b, c, d]: number[]): Flight {
  const all = WHO.filter((w) => w !== last)
  const heading = b * Math.PI * 2
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)]
  const aside = (c - 0.5) * 15
  const at = (u: number) => project(cam, cos * u - sin * aside, sin * u + cos * aside, 95 + d * 60)
  return { who: all[Math.floor(a * all.length) % all.length], heading, from: at(-OUT), to: at(OUT), ms: ((OUT * 2) / PACE) * 1000 }
}

export function Sky({ cam, view }: { cam: Camera; view: { x: number; y: number; w: number; h: number } }) {
  const ref = useRef<HTMLDivElement>(null)
  const { on, look } = useContext(Moves)
  const calm = useCalm()
  const hidden = useHidden()
  const { x, y, w: vw, h: vh } = view
  useEffect(() => {
    const el = ref.current
    if (!el || !on || calm || hidden || typeof Path2D === 'undefined') return
    let last: Flyer | null = null
    let wait: ReturnType<typeof setTimeout>
    let land = () => {}
    const go = () => {
      const next = flight(cam, last, [Math.random(), Math.random(), Math.random(), Math.random()])
      last = next.who
      const model = FLYERS[next.who]
      const k = Math.min(el.clientWidth / vw, el.clientHeight / vh)
      const [ox, oy] = [(el.clientWidth - vw * k) / 2 - x * k, (el.clientHeight - vh * k) / 2 - y * k]
      const half = model.long * cam.scale * NEAR * k * 0.72
      const c = document.createElement('canvas')
      const px = Math.min(2, window.devicePixelRatio || 1)
      c.width = c.height = Math.ceil(half * 2 * px)
      Object.assign(c.style, { width: `${half * 2}px`, height: `${half * 2}px` })
      const g = c.getContext('2d')
      if (!g || !k) return
      const css = getComputedStyle(el)
      const of = (n: string) => css.getPropertyValue(n).trim()
      const ink = { ...model.ink, glass: '#123a4a', bg: '#07080c', core: '#ffffff' }
      let side: 0 | 1 = 0
      const paint = () => {
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, c.width, c.height)
        g.setTransform(px, 0, 0, px, c.width / 2, c.height / 2)
        drawModel(g, { theta: cam.theta, scale: cam.scale * NEAR * k, tilt: cam.tilt }, model, next.heading, ink, side)
        side = side ? 0 : 1
      }
      paint()
      c.dataset.flyer = next.who
      if (of('--scheme') === 'light') c.dataset.paper = ''
      el.append(c)
      const put = ([px0, py0]: P2) => `translate(${px0 * k + ox - half}px, ${py0 * k + oy - half}px)`
      const move = c.animate([{ transform: put(next.from), opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { transform: put(next.to), opacity: 0 }], { duration: next.ms, fill: 'both' })
      // Its two lights take turns, a little over once a second.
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
