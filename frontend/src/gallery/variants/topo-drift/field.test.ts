import { describe, expect, it } from 'vitest'
import { contours, levelLines, streams } from './contour'
import { blend, buildGrid, dominant, sample, sourcesKey, type Grid, type Source } from './field'
import { PALETTES, contrast, hex, mix, rampAt, type RGB } from './palette'

const hill: Source = { id: 'a', x: 0.5, y: 0.5, h: 1, sx: 0.1, sy: 0.1, name: 'Research', detail: '1.2 GB live' }
const land = (sources: Source[], rough = 0, links = [] as { a: string; b: string; h: number }[]) => buildGrid({ sources, rough, links }, 81, 81, 1)
const flat = (z: number): Grid => ({ cols: 41, rows: 41, z: new Float32Array(41 * 41).fill(z), max: z })

describe('topo-drift field', () => {
  it('makes a summit exactly as tall as its number, where the page put it', () => {
    const g = land([hill], 0.3)
    expect(sample(g, 0.5, 0.5)).toBeCloseTo(1, 1)
    expect(g.max).toBeLessThan(1.06)
    expect(sample(land([hill]), 0.03, 0.03)).toBeLessThan(0.05)
  })

  it('joins two mountains over a saddle, lower than both and higher than the ground beside it', () => {
    const a = { ...hill, id: 'a', x: 0.2 }
    const b = { ...hill, id: 'b', x: 0.8 }
    const g = land([a, b], 0, [{ a: 'a', b: 'b', h: 0.5 }])
    const column = Array.from({ length: 41 }, (_, i) => sample(g, 0.5, i / 40))
    expect(Math.max(...column)).toBeGreaterThan(0.18)
    expect(Math.max(...column)).toBeLessThan(0.6)
    expect(sample(g, 0.2, 0.5)).toBeCloseTo(1, 1)
  })

  it('sinks a basin under the waterline', () => {
    const g = land([{ ...hill, shape: 'basin', h: -0.4 }], 0.2)
    expect(sample(g, 0.5, 0.5)).toBeLessThan(0)
    expect(levelLines(g, 0.02).length).toBeGreaterThan(0)
  })

  it('eases between two lands', () => {
    expect(blend(flat(1), flat(3), 0.5).z[7]).toBeCloseTo(2)
  })

  it('names what raised the ground, and nothing on open ground', () => {
    expect(dominant([hill], 0.5, 0.52)?.name).toBe('Research')
    expect(dominant([hill], 0.05, 0.05)).toBeNull()
  })

  it('keys the field by its data only', () => {
    expect(sourcesKey([hill])).toBe(sourcesKey([{ ...hill, detail: 'changed words' }]))
    expect(sourcesKey([hill])).not.toBe(sourcesKey([{ ...hill, h: 0.5 }]))
  })
})

describe('topo-drift contours', () => {
  const cone = (sign: number): Grid => {
    const g = flat(0)
    for (let j = 0; j < 41; j++) for (let i = 0; i < 41; i++) g.z[j * 41 + i] = 1 + sign * (1 - Math.hypot(i - 20, j - 20) / 20)
    return { ...g, max: 2 }
  }

  it('closes one ring per level around a hill, every fifth heavier', () => {
    const { lines } = contours(cone(1), 0.1, false)
    const rings = lines.filter((l) => l.closed && !l.basin)
    expect(rings.length).toBeGreaterThanOrEqual(8)
    expect(rings.filter((l) => l.index).map((l) => l.n)).toEqual([15])
    const r = rings.find((l) => l.n === 15)
    expect(Math.hypot((r?.pts[0] ?? 0) - 20, (r?.pts[1] ?? 0) - 20)).toBeCloseTo(10, 0)
  })

  it('knows a hollow from a hill', () => {
    const closed = contours(cone(-1), 0.1, false).lines.filter((l) => l.closed)
    expect(closed.length).toBeGreaterThan(5)
    expect(closed.every((l) => l.basin)).toBe(true)
  })

  it('draws half lines only where the ground is nearly flat', () => {
    expect(contours(cone(1), 0.1).lines.some((l) => l.half)).toBe(false)
    const gentle = cone(1)
    gentle.z = gentle.z.map((v) => v * 0.1)
    expect(contours({ ...gentle, max: 0.2 }, 0.05).lines.some((l) => l.half)).toBe(true)
  })

  it('runs streams downhill to the edge', () => {
    const [s] = streams(cone(1), -1, [{ x: 0.55, y: 0.5 }])
    const n = s.pts.length
    expect(Math.hypot(s.pts[n - 2] - 20, s.pts[n - 1] - 20)).toBeGreaterThan(16)
  })
})

describe('topo-drift themes', () => {
  it('keeps text at 4.5:1 on the ground, on cards and on raised fields', () => {
    for (const p of Object.values(PALETTES)) {
      for (const bg of [p.ground, p.plate, p.raised]) for (const c of [p.text, p.text2, p.text3, p.urgent, p.accent]) expect(contrast(c, bg), `${p.id} ${c} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps labels readable on every height of the land, in light and in shade, and on water', () => {
    for (const p of Object.values(PALETTES)) {
      for (let i = 0; i <= 10; i++) {
        const c = rampAt(p, i / 10)
        const toHex = (x: RGB) => `#${x.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
        // Slopes rarely reach half of the full light or shade where a label sits.
        const lit = mix(toHex(c), p.land.lightColor, p.land.light * 0.5)
        const shade = c.map((v) => v * (1 - p.land.shade * 0.5)) as RGB
        for (const bg of [c, lit, shade]) for (const ink of [p.land.label, p.text]) expect(contrast(ink, bg), `${p.id} ${ink} at ${i}`).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(p.text, hex(p.land.water))).toBeGreaterThanOrEqual(4.5)
    }
  })
})
