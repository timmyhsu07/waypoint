import { describe, expect, it } from 'vitest'
import { MARGIN, dividerThorns, frameGeometry, wordmarkThorns } from './sigil'

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)

describe('cybersigil frames', () => {
  it('draws finite paths that stay inside the overflowing box', () => {
    const g = frameGeometry(400, 300, 'dense', true)
    expect(g.w).toBe(400 + 2 * MARGIN)
    for (const n of numbers(g.outline + g.thorns)) {
      expect(Number.isFinite(n)).toBe(true)
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThanOrEqual(Math.max(g.w, g.h))
    }
  })
  it('caches per size and density', () => {
    expect(frameGeometry(320, 200, 'sparse', true)).toBe(frameGeometry(320, 200, 'sparse', true))
    expect(frameGeometry(320, 200, 'dense', true).thorns.length).toBeGreaterThan(frameGeometry(320, 200, 'sparse', true).thorns.length)
  })
  it('leaves the head off narrow or headless frames', () => {
    expect(frameGeometry(500, 200, 'sparse', false).thorns.length).toBeLessThan(frameGeometry(500, 200, 'sparse', true).thorns.length)
  })
  it('makes the divider and wordmark paths', () => {
    expect(numbers(dividerThorns(100, 7)).every(Number.isFinite)).toBe(true)
    expect(numbers(wordmarkThorns(240, 40, 120)).every(Number.isFinite)).toBe(true)
  })
})
