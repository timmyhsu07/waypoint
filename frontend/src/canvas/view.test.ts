import { describe, expect, it } from 'vitest'
import { sameView, bounds, canvasDelta, clampZoom, fitView, keyAction, layoutScale, revealView, toCanvas, zoomAt, zoomBy } from './view'

describe('view', () => {
  it('clamps zoom', () => {
    expect(clampZoom(0.1)).toBe(0.25)
    expect(clampZoom(5)).toBe(2)
    expect(clampZoom(1)).toBe(1)
  })
  it('zoomAt keeps the point fixed', () => {
    const v = { x: 30, y: -20, zoom: 1 }
    const p = { x: 200, y: 150 }
    const before = toCanvas(v, p)
    const next = zoomAt(v, 1.5, p)
    const after = toCanvas(next, p)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
    expect(next.zoom).toBe(1.5)
  })
  it('zoomBy uses the centre', () => {
    const next = zoomBy({ x: 0, y: 0, zoom: 1 }, 2, { w: 400, h: 200 })
    expect(toCanvas(next, { x: 200, y: 100 })).toEqual({ x: 200, y: 100 })
  })
  it('toCanvas round trip', () => {
    const v = { x: 40, y: 10, zoom: 0.5 }
    const c = toCanvas(v, { x: 140, y: 60 })
    expect(c.x * v.zoom + v.x).toBeCloseTo(140)
    expect(c.y * v.zoom + v.y).toBeCloseTo(60)
  })
  it('canvasDelta divides by zoom', () => {
    expect(canvasDelta(10, 20, 0.5)).toEqual({ x: 20, y: 40 })
    expect(canvasDelta(10, 20, 2)).toEqual({ x: 5, y: 10 })
  })
  it('bounds', () => {
    expect(bounds([])).toBeNull()
    expect(bounds([{ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 30, w: 10, h: 10 }])).toEqual({ x: 0, y: 0, w: 30, h: 40 })
  })
  it('fitView wide, tall, tiny, empty', () => {
    const vp = { w: 1000, h: 600 }
    const wide = fitView({ x: 0, y: 0, w: 2000, h: 500 }, vp)
    expect(wide.zoom).toBeCloseTo(900 / 2000)
    const tall = fitView({ x: 0, y: 0, w: 500, h: 1500 }, vp)
    expect(tall.zoom).toBeCloseTo(500 / 1500)
    const tiny = fitView({ x: 100, y: 100, w: 50, h: 50 }, vp)
    expect(tiny.zoom).toBe(1)
    expect(tiny.x + 125).toBeCloseTo(500)
    expect(tiny.y + 125).toBeCloseTo(300)
    expect(fitView(null, vp)).toEqual({ x: 0, y: 0, zoom: 1 })
    expect(fitView({ x: 0, y: 0, w: 1e9, h: 1e9 }, vp).zoom).toBe(0.25)
  })
  it('keyAction', () => {
    const k = (key: string, ctrlKey = true, metaKey = false) => keyAction({ key, ctrlKey, metaKey })
    expect(k('=')).toBe('in')
    expect(k('+', false, true)).toBe('in')
    expect(k('-')).toBe('out')
    expect(k('_')).toBe('out')
    expect(k('0')).toBe('fit')
    expect(k('-', false, false)).toBeNull()
    expect(k('a')).toBeNull()
  })
  it('sameView', () => {
    expect(sameView({ x: 1, y: 2, zoom: 1 }, { x: 1, y: 2, zoom: 1 })).toBe(true)
    expect(sameView({ x: 1, y: 2, zoom: 1 }, { x: 1, y: 3, zoom: 1 })).toBe(false)
  })
})

describe('layoutScale', () => {
  it('is on-screen width over layout width, 1 when there is no layout width', () => {
    expect(layoutScale({ getBoundingClientRect: () => ({ width: 80 }), offsetWidth: 100 })).toBe(0.8)
    expect(layoutScale({ getBoundingClientRect: () => ({ width: 0 }), offsetWidth: 0 })).toBe(1)
  })
})

describe('revealView', () => {
  const vp = { w: 400, h: 300 }
  it('leaves a visible rect alone', () => {
    const v = { x: 0, y: 0, zoom: 1 }
    expect(revealView(v, { x: 50, y: 50, w: 100, h: 100 }, vp)).toEqual(v)
  })
  it('pans the least amount, keeping zoom', () => {
    expect(revealView({ x: 0, y: 0, zoom: 0.5 }, { x: 1000, y: 100, w: 200, h: 100 }, vp)).toEqual({ x: -220, y: 0, zoom: 0.5 })
    expect(revealView({ x: 0, y: 0, zoom: 1 }, { x: -100, y: -50, w: 100, h: 100 }, vp)).toEqual({ x: 120, y: 70, zoom: 1 })
  })
  it('pins a rect bigger than the viewport to its top left', () => {
    expect(revealView({ x: 0, y: 0, zoom: 1 }, { x: 100, y: 100, w: 900, h: 900 }, vp)).toEqual({ x: -80, y: -80, zoom: 1 })
  })
})
