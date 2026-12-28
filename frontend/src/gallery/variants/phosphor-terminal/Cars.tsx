// The cars among the workspaces: on the streets between the plots and on the expressway over them (roads.ts). They share the
// canvas of the city's lights (Life.tsx), and are cut to where each road can be seen: what the city paints after a road takes it away again.

import { useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import type { Draw } from '../../kit/motion'
import { HALF } from './city'
import { project, type Camera } from './iso'
import { FINE, useLights, type Alive } from './Life'
import { lane, onStreet, type Street } from './roads'
import { carInk, carOf, clock, garage, read, seenOf, wayOf, type Car, type Fit, type Sheet } from './traffic'

/** Something the city paints, in its order: a road of one of the two kinds, or what hides one. */
export type Veil = { d: string; road: 'street' | 'over' | null }
type Roads = { over: Street; wide: Street; short: Street; z: (u: number) => number; from: number; to: number }
type Box = { x: number; y: number; w: number; h: number }

type On = { cam: Camera; roads: Roads | null; veil: Veil[]; plates: (Box & { up: number })[]; view: Box }
/** The sheets are half as fine as the picture: nobody sees them. */
const HALF_AS = 0.5

function useStreetCars({ cam, roads, veil, plates, view }: On): Draw | null {
  const { x, y, w: vw, h: vh } = view
  const held = JSON.stringify(plates)
  return useMemo((): Draw | null => {
    if (!roads || !veil.length) return null
    let paint: { size: string; draw: ReturnType<typeof garage> } | null = null
    let sheets: { size: string; street: Sheet | null; over: Sheet | null } | null = null
    /** Reads where the streets, and the road over them, can be seen: a sheet for the picture. */
    const make = (w: number, h: number, fit: Fit) => {
      const shapes = veil.map((v) => ({ d: new Path2D(v.d), road: v.road }))
      for (const m of JSON.parse(held) as typeof plates) {
        const d = new Path2D()
        d.rect(m.x, m.y - m.up, m.w, m.h)
        shapes.push({ d, road: null })
      }
      const [street, over] = (['street', 'over'] as const).map((mine) => {
        const c = document.createElement('canvas')
        ;[c.width, c.height] = [Math.ceil(w * HALF_AS), Math.ceil(h * HALF_AS)]
        const g = c.getContext('2d', { willReadFrequently: true })
        if (!g) return null
        g.setTransform(fit.k, 0, 0, fit.k, fit.x, fit.y)
        for (const s of shapes) {
          g.globalCompositeOperation = s.road === mine ? 'source-over' : 'destination-out'
          g.fill(s.d)
        }
        return read(g)
      })
      return { size: `${w} ${h}`, street, over }
    }
    return (g, w, h, t, _ink, of) => {
      const k = Math.min(w / vw, h / vh)
      const fit: Fit = { k, x: (w - vw * k) / 2 - x * k, y: (h - vh * k) / 2 - y * k }
      const small: Fit = { k: k * HALF_AS, x: fit.x * HALF_AS, y: fit.y * HALF_AS }
      if (sheets?.size !== `${w} ${h}`) sheets = make(w, h, small)
      const size = `${w} ${h} ${of('--bg')}`
      if (paint?.size !== size) paint = { size, draw: garage(cam, carInk(of), (k * g.canvas.width) / w) }
      g.save()
      g.translate(fit.x, fit.y)
      g.scale(k, k)
      for (const kind of ['street', 'over'] as const) {
        const cars: Car[] = []
        const sheet = sheets[kind]
        if (!sheet) continue
        const run = (r: Street, from: number, to: number, z: (u: number) => number) => {
          for (const [way, side] of [[1, 0.21], [-1, -0.21]] as const)
            for (const { u, id } of lane(r, way, clock(t > 0), from, to)) {
              const at = (d: number) => project(cam, ...onStreet(r, u + d, side), z(u))
              // It comes out of the rock and goes back into it.
              const part = seenOf(at(0.4), at(-0.4), sheet, small) * Math.min(1, (u - from) / 0.6, (to - u) / 0.6)
              if (part > 0) cars.push({ p: at(0), ...carOf(id), way: wayOf(r.turned, way), seen: part })
            }
        }
        if (kind === 'over') run(roads.over, roads.from, roads.to, roads.z)
        else {
          run(roads.wide, -HALF, HALF, () => 0)
          run(roads.short, -HALF, 3, () => 0)
        }
        paint.draw(g, cars)
      }
      g.restore()
    }
  }, [cam, roads, veil, held, x, y, vw, vh])
}

/** The cars, and the lights over them: everything that moves in the drawn city is one picture. */
export function Living({ list, ...on }: On & { list: Alive[] }) {
  const cars = useStreetCars(on)
  const lights = useLights(list, on.view)
  const draw = useMemo((): Draw => (...frame) => {
    cars?.(...frame)
    lights(...frame)
  }, [cars, lights])
  return cars || list.length ? <Moving className="pt-life" draw={draw} ms={cars ? 100 : 200} fine={FINE} /> : null
}
