// The cars among the workspaces: on the streets between the plots and on the expressway over them (roads.ts). One canvas over
// the drawing, cut to where each road can be seen: what the city paints after a road takes it away again.

import { useMemo } from 'react'
import { Moving } from '../../kit/Moving'
import type { Draw } from '../../kit/motion'
import { HALF } from './city'
import { project, type Camera } from './iso'
import { lane, onStreet, type Street } from './roads'
import { add, read, shine, streaks, type Fit, type Sheet } from './traffic'

/** Something the city paints, in its order: a road of one of the two kinds, or what hides one. */
export type Veil = { d: string; road: 'street' | 'over' | null }
type Roads = { over: Street; wide: Street; short: Street; z: (u: number) => number; from: number; to: number }
type Box = { x: number; y: number; w: number; h: number }

export function Cars({ cam, roads, veil, plates, view }: { cam: Camera; roads: Roads; veil: Veil[]; plates: (Box & { up: number })[]; view: Box }) {
  const { x, y, w: vw, h: vh } = view
  const held = JSON.stringify(plates)
  const draw = useMemo((): Draw => {
    let sheets: { size: string; street: Sheet | null; over: Sheet | null } | null = null
    /** Reads where the streets, and the road over them, can be seen: a sheet the size of the picture in CSS pixels. */
    const make = (w: number, h: number, fit: Fit) => {
      const shapes = veil.map((v) => ({ d: new Path2D(v.d), road: v.road }))
      for (const m of JSON.parse(held) as typeof plates) {
        const d = new Path2D()
        d.rect(m.x, m.y - m.up, m.w, m.h)
        shapes.push({ d, road: null })
      }
      const [street, over] = (['street', 'over'] as const).map((mine) => {
        const c = document.createElement('canvas')
        ;[c.width, c.height] = [Math.ceil(w), Math.ceil(h)]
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
      if (sheets?.size !== `${w} ${h}`) sheets = make(w, h, fit)
      const ink = { coming: `color-mix(in srgb, ${of('--mark')} 45%, ${of('--core')})`, going: of('--hot'), core: of('--core') }
      g.translate(fit.x, fit.y)
      g.scale(k, k)
      for (const kind of ['street', 'over'] as const) {
        const cars = streaks()
        const sheet = sheets[kind]
        if (!sheet) continue
        const run = (r: Street, from: number, to: number, z: (u: number) => number) => {
          for (const [way, side] of [[1, 0.2], [-1, -0.2]] as const)
            for (const u of lane(r, way, 40 + t, from, to)) {
              const back = Math.max(from, Math.min(to, u - way * (r.pace > 3 ? 0.62 : 0.4)))
              add(cars, project(cam, ...onStreet(r, u, side), z(u)), project(cam, ...onStreet(r, back, side), z(back)), sheet, fit)
            }
        }
        if (kind === 'over') run(roads.over, roads.from, roads.to, roads.z)
        else {
          run(roads.wide, -HALF, HALF, () => 0)
          run(roads.short, -HALF, 3, () => 0)
        }
        shine(g, cars, ink, 1.6, 1)
      }
    }
  }, [cam, roads, veil, held, x, y, vw, vh])
  return <Moving className="pt-life" draw={draw} ms={100} />
}
