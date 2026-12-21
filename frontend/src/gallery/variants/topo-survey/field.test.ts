import { describe, expect, test } from 'vitest'
import { contours, duration, elevation, spreadAt, gaps, hillOf, hour12, isIndex, minutesOf, parseCoords, placeTodos, radiusAt, sectionPath } from './field'

describe('topo-survey field', () => {
  test('a hill with no live memory draws no contours', () => {
    expect(contours([hillOf('prep', 4, 0, 0.7)], 0.1)).toEqual([])
  })

  test('contours step by the interval up to the summit, every 0.5 GB an index line', () => {
    const list = contours([hillOf('research', 0, 1.21, 1.9)], 0.1)
    expect(list.map((c) => c.level)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2])
    expect(list.filter((c) => c.index).map((c) => c.level)).toEqual([0.5, 1])
    expect(list.every((c) => c.d.startsWith('M'))).toBe(true)
    expect(isIndex(1.5)).toBe(true)
    expect(isIndex(0.3)).toBe(false)
  })

  test('a busy hill is steeper than an idle one, and a lobe widens it toward its window', () => {
    const busy = hillOf('research', 0, 1.9, 1.9)
    const idle = hillOf('research', 0, 0.5, 1.9)
    expect(busy.sigma).toBeLessThan(idle.sigma)
    const lobed = hillOf('research', 0, 1, 1.9, [{ angle: 0, weight: 0.5 }])
    expect(spreadAt(lobed, 0)).toBeGreaterThan(spreadAt(lobed, Math.PI))
    expect(elevation([lobed], lobed.x, lobed.y)).toBeCloseTo(1)
  })

  test('the full-memory outline radius', () => {
    expect(radiusAt(0.05, 60, 0.1)).toBe(0)
    expect(radiusAt(1, 60, 0.1)).toBeGreaterThan(60)
  })

  test('free time and to dos placed after now', () => {
    const ev = [{ start: 13, end: 14 }, { start: 15, end: 16.5 }]
    expect(gaps(ev, 12, 17)).toEqual([{ start: 12, end: 13 }, { start: 14, end: 15 }, { start: 16.5, end: 17 }])
    const [a, b] = placeTodos(ev, [30, 90], 16, 22)
    expect(a).toEqual({ start: 16.5, end: 17 })
    expect(b).toEqual({ start: 17, end: 18.5 })
    expect(placeTodos(ev, [600], 16, 22)).toEqual([null])
  })

  test('section path ramps at each change', () => {
    const d = sectionPath([{ start: 9, end: 10 }], 8, 12, (h) => h, (l) => -l, 0.2)
    expect(d).toBe('M8 0L8.9 0L9.1 -1L9.9 -1L10.1 0L12 0')
  })

  test('words and numbers', () => {
    expect(hour12(17 + 20 / 60)).toBe('5:20 PM')
    expect(hour12(12, true)).toBe('12 PM')
    expect(duration(2.25)).toBe('2h 15m')
    expect(duration(0.5)).toBe('30m')
    expect(minutesOf('1.5h')).toBe(90)
    expect(minutesOf('25m')).toBe(25)
    expect(minutesOf('')).toBe(0)
    expect(parseCoords('40.5008° N, 74.4474° W')).toEqual({ lat: 40.5008, lon: -74.4474 })
  })
})
