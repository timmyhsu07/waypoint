import { describe, expect, it } from 'vitest'
import { blockProfile, closeBelow, contrast, durationLabel, planContours, ridge, sectionHeights, sectionPath, smoothPath } from './profiles'
import { WATER } from './terrain/world'

describe('blockProfile', () => {
  it('stays flat on free time and rises over each block', () => {
    const x = (h: number) => (h - 8) * 10
    const d = blockProfile([{ start: 10, end: 11 }], x, 100, 40, 20, 8, 22)
    expect(d.startsWith('M 0 100')).toBe(true)
    expect(d).toContain('L 30 40')
    expect(d.endsWith('L 140 100')).toBe(true)
  })
  it('draws a deadline as a sharp peak', () => {
    const d = blockProfile([{ start: 20, end: 22, peak: true }], (h) => h, 50, 30, 10, 8, 22)
    expect(d).toContain('L 21 10')
  })
  it('closes a fill below the line', () => {
    expect(closeBelow('M 0 5 L 10 5', 0, 10, 20)).toBe('M 0 5 L 10 5 L 10 20 L 0 20 Z')
  })
})

describe('ridge', () => {
  it('puts higher shares on higher summits and dips between them', () => {
    const r = ridge([0, 0.5, 1], 0, 300, 200, 100)
    expect(r.summits.map((s) => s.y)).toEqual([186, 136, 86])
    const saddle = r.pts.find((p) => p.x === (r.summits[1].x + r.summits[2].x) / 2)
    expect(saddle && saddle.y).toBeGreaterThan(r.summits[1].y)
    expect(smoothPath(r.pts).startsWith('M 0 200')).toBe(true)
  })
})

describe('sectionPath', () => {
  it('cuts water where the ground is below the water line', () => {
    const s = sectionPath([2, 1, WATER - 0.5, WATER - 0.6, 1, 2], 500, 10, 100, 140)
    expect(s.water).toMatch(/^M [\d.]+ [\d.]+/)
    expect(s.yOf(2)).toBeLessThan(s.yOf(1))
    expect(s.yOf(2)).toBeGreaterThanOrEqual(10)
  })
  it('samples the real land', () => {
    const h = sectionHeights([0, 0], [40, 0], 20)
    expect(h).toHaveLength(21)
    expect(Math.max(...h)).toBeGreaterThan(Math.min(...h))
  })
})

describe('planContours', () => {
  it('draws contour segments over hilly ground, quickly', () => {
    const t0 = performance.now()
    const c = planContours(2, 4, 0.025, 1440, 1400, 10)
    expect(performance.now() - t0).toBeLessThan(400)
    expect(c.minor.length).toBeGreaterThan(100)
    expect(c.minor.startsWith('M')).toBe(true)
  })
})

describe('labels and contrast', () => {
  it('formats durations', () => {
    expect(durationLabel(2.25)).toBe('2 h 15 min')
    expect(durationLabel(0.75)).toBe('45 min')
    expect(durationLabel(3)).toBe('3 h')
  })
  it('computes WCAG contrast', () => {
    expect(contrast([0, 0, 0], [1, 1, 1])).toBeCloseTo(21, 0)
    expect(contrast([1, 1, 1], [1, 1, 1])).toBeCloseTo(1, 5)
  })
})
