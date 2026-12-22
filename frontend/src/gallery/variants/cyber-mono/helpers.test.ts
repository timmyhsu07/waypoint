import { describe, expect, it } from 'vitest'
import { SUN, along, clock12, dayBefore, layout, liveMem, moved, readPlaces, splitLinks, sunPixel, toMarkdown, wire, wordPaths } from './helpers'

describe('cyber-mono helpers', () => {
  it('sums only live memory', () => {
    expect(liveMem([{ memGb: 0.62, mode: 'live' }, { memGb: 0.4, mode: 'asleep' }, { memGb: 0.18, mode: 'live' }])).toBe(0.8)
  })
  it('writes 12-hour times', () => {
    expect(clock12(17.5)).toBe('5:30 PM')
    expect(clock12(12.25)).toBe('12:15 PM')
    expect(clock12(9.9999)).toBe('10:00 AM')
  })
  it('clamps positions on a strip and counts days back', () => {
    expect(along(7, 8, 22)).toBe(0)
    expect(along(15, 8, 22)).toBe(0.5)
    expect(dayBefore('2026-12-14', 13)).toBe('1 Dec')
  })
  it('turns blocks into markdown and splits links', () => {
    expect(toMarkdown('W', [{ kind: 'h', text: 'Goals' }, { kind: 'check', text: 'A', done: true }])).toBe('# W\n\n## Goals\n- [x] A')
    expect(splitLinks('See [[GLIMPSE log]] now').filter((p) => p.link)).toEqual([{ text: 'GLIMPSE log', link: true }])
  })
  it('lays boxes inside the board, clear of the trunk and each other', () => {
    const { trunk, rects } = layout(1024, 720, [9, 8, 8, 7, 5, 6])
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(1024)
      expect(r.y + r.h).toBeLessThanOrEqual(720)
      expect(trunk < r.y || trunk > r.y + r.h).toBe(true)
    }
    expect(rects[0].x + rects[0].w).toBeLessThan(rects[1].x)
  })
  it('keeps a moved box on the board and wires it from the nearer side', () => {
    const r = { x: 100, y: 100, w: 200, h: 100 }
    expect(moved(r, [5000, -5000], 800, 600)).toEqual({ x: 600, y: 0, w: 200, h: 100 })
    expect(wire(r, 300)).toEqual({ d: 'M0 300H200V200', x: 200, y: 200 })
    expect(wire(r, 50).y).toBe(100)
    expect(wire(r, 150)).toEqual({ d: 'M0 150H100', x: 100, y: 150 })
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
    const p = wordPaths('WAYPOINT')
    expect(p.w).toBe(145)
    expect(p.face.length).toBeGreaterThan(0)
    expect(p.back.length).toBeGreaterThan(0)
  })
})
