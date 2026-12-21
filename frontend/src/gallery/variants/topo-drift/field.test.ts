import { describe, expect, it } from 'vitest'
import { buildGrid, contours, dominant, isoline, levelOf, sample, sourcesKey, type Source } from './field'
import { contrast, PALETTES } from './palette'

const hill: Source = { id: 'a', x: 0.5, y: 0.5, h: 1, sx: 0.1, sy: 0.1, name: 'Research', detail: '1.2 GB live' }

describe('topo-drift field', () => {
  it('rises where the data is and stays low elsewhere', () => {
    const g = buildGrid([hill], 41, 41, 0)
    expect(sample(g, 0.5, 0.5)).toBeGreaterThan(0.9)
    expect(sample(g, 0.05, 0.05)).toBeLessThan(0.01)
  })

  it('draws more lines for a taller rise', () => {
    const low = contours(buildGrid([{ ...hill, h: 0.4 }], 41, 41, 0), 0.1)
    const high = contours(buildGrid([hill], 41, 41, 0), 0.1)
    expect(high.levels.length).toBeGreaterThan(low.levels.length)
    expect(high.levels.filter((l) => l.index).map((l) => l.level)).toEqual([5])
  })

  it('closes a ring around a single hill', () => {
    const g = buildGrid([hill], 41, 41, 0)
    expect(isoline(g, 0.5).length).toBeGreaterThan(20 * 4)
    expect(isoline(g, 2).length).toBe(0)
  })

  it('names what raised the ground, and nothing on open ground', () => {
    expect(dominant([hill], 0.5, 0.52, 0.1)?.name).toBe('Research')
    expect(dominant([hill], 0.05, 0.05, 0.1)).toBeNull()
    expect(levelOf(0.37, 0.1)).toBe(3)
  })

  it('keys the field by its data only', () => {
    expect(sourcesKey([hill])).toBe(sourcesKey([{ ...hill, detail: 'changed words' }]))
    expect(sourcesKey([hill])).not.toBe(sourcesKey([{ ...hill, h: 0.5 }]))
  })

  it('keeps body text at 4.5:1 on the ground in both themes', () => {
    for (const p of Object.values(PALETTES)) {
      for (const c of [p.text, p.text2, p.text3, p.accentInk]) expect(contrast(c, p.ground)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
