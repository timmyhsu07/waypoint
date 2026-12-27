import { describe, expect, it } from 'vitest'
import { SUN, along, clock12, hour12, liveMem, span, sunPixel } from './helpers'
import { wordPixels } from '../../kit/wordmark'
import { fitView, hits, layout, readPlaces, settle, settleAll, wire } from './layout'

describe('cyber-mono helpers', () => {
  it('sums only live memory', () => {
    expect(liveMem([{ memGb: 0.62, status: 'open' }, { memGb: 0.4, status: 'asleep' }, { memGb: 0.18, status: 'open' }])).toBe(0.8)
  })
  it('writes 12-hour times', () => {
    expect(clock12(17.5)).toBe('5:30 PM')
    expect(clock12(12.25)).toBe('12:15 PM')
    expect(clock12(9.9999)).toBe('10:00 AM')
  })
  it('clamps positions on a strip and shortens times', () => {
    expect(along(7, 8, 22)).toBe(0)
    expect(along(15, 8, 22)).toBe(0.5)
    expect([hour12(9), span(100), span(60)]).toEqual(['9 AM', '1h 40m', '1h'])
  })
  it.each([[788, true], [708, true], [788, false]])('lays boxes and panels at %i px clear of the trunk and each other', (H, strip) => {
    const { trunk, rects, dock, strips, rowH } = layout(1340, H, [9, 8, 8, 7, 5], strip)
    expect(rowH).toBeGreaterThanOrEqual(24)
    const all = [...rects, dock, ...strips]
    all.forEach((r, i) => {
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(1340)
      expect(r.y + r.h).toBeLessThanOrEqual(H)
      expect(trunk < r.y || trunk > r.y + r.h).toBe(true)
      all.forEach((o, k) => k !== i && expect(hits(r, o, 0), `${i} and ${k}`).toBe(false))
    })
  })
  it('keeps full boxes off the strip under them when there is little height', () => {
    const { rects, strips } = layout(1340, 660, [9, 13, 9, 13, 9], true)
    for (const r of rects) for (const o of strips) expect(hits(r, o, 0)).toBe(false)
    expect(Math.min(...rects.map((r) => r.h))).toBeGreaterThan(120)
  })
  it('puts a dropped box on the nearest free spot, never on another', () => {
    const a = { x: 0, y: 0, w: 300, h: 200 }
    const b = { x: 320, y: 0, w: 300, h: 200 }
    const free = { x: 900, y: 0, w: 100, h: 100 }
    expect(settle(free, [a, b])).toEqual(free)
    const down = settle({ x: 330, y: 150, w: 100, h: 100 }, [a, b])
    expect(down).toEqual({ x: 330, y: 210, w: 100, h: 100 })
    const many = settleAll([{ id: 'a', home: a }, { id: 'b', home: b }, { id: 'c', home: { ...free, x: 700 } }], { a: [310, 20], c: [-380, 40] }, [])
    const list = Object.values(many)
    list.forEach((r, i) => list.forEach((o, k) => k !== i && expect(hits(r, o, 0)).toBe(false)))
    expect(many.b).toEqual(b)
  })
  it('wires a box from the nearer side', () => {
    const r = { x: 100, y: 100, w: 200, h: 100 }
    expect(wire(r, { x: 0, y: 300 })).toEqual({ d: 'M0 300H200V200', x: 200, y: 200 })
    expect(wire(r, { x: 0, y: 50 }).y).toBe(100)
    expect(wire(r, { x: 0, y: 150 })).toEqual({ d: 'M0 150H100', x: 100, y: 150 })
    expect(wire(r, { x: 500, y: 150 }).x).toBe(300)
  })
  it('fits what lies outside the view and leaves the rest at 100%', () => {
    expect(fitView([{ x: 0, y: 0, w: 800, h: 600 }], 1000, 700)).toEqual({ x: 0, y: 0, z: 1 })
    expect(fitView([{ x: 0, y: 0, w: 2000, h: 600 }], 1000, 700).z).toBe(0.5)
  })
  it('reads saved places and ignores anything else', () => {
    expect(readPlaces('{"prep":[25,-50],"x":"no"}')).toEqual({ prep: [25, -50] })
    expect(readPlaces('not json')).toEqual({})
  })
  it('sinks the sun as the day goes', () => {
    const count = (gone: number) => {
      let n = 0
      for (let y = 0; y < SUN.horizon; y++) for (let x = 0; x < SUN.cols; x++) n += Number(sunPixel(x, y, gone))
      return n
    }
    expect(count(0)).toBeGreaterThan(count(0.6))
    expect(count(0.6)).toBeGreaterThan(count(1))
  })
  it('draws the wordmark with a face and a depth', () => {
    const p = wordPixels('WAYPOINT')
    expect(p.w).toBe(145)
    expect(p.face.size).toBeGreaterThan(0)
    expect(p.back.size).toBeGreaterThan(0)
  })
})
