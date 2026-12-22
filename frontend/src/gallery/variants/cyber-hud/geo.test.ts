import { describe, expect, it } from 'vitest'
import { fit, neighbor, PLACES, PX_PER_GB, route, slabs, zoomAt } from './geo'

describe('cyber-hud map', () => {
  it('stacks open windows by memory on top of asleep plates', () => {
    const s = slabs([
      { index: 0, memGb: 0.5, mode: 'live' },
      { index: 1, memGb: 2, mode: 'asleep' },
    ])
    expect(s.map((x) => x.index)).toEqual([1, 0])
    expect(s[1].z1 - s[1].z0).toBeCloseTo(0.5 * PX_PER_GB - 3)
  })
  it('runs a route from Today to the place', () => {
    const r = route(PLACES.prep, 2, 'a')
    expect(r[0]).toEqual({ x: 0, y: 0 })
    expect(r[r.length - 1]).toEqual(PLACES.prep)
  })
  it('keeps the point under the cursor when zooming', () => {
    const v = fit(980, 800, 320)
    const z = zoomAt(v, 1.2, 300, 200)
    expect((300 - z.x) / z.k).toBeCloseTo((300 - v.x) / v.k)
  })
  it('reaches every place with the arrow keys', () => {
    const ids = Object.keys(PLACES)
    const seen = new Set(['research'])
    for (let n = 0; n < 5; n++) for (const id of [...seen]) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) seen.add(neighbor(ids, id, x, y))
    expect([...seen].sort()).toEqual([...ids].sort())
  })
})
