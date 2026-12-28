import { describe, expect, it } from 'vitest'
import { DESIGNS } from './designs'
import { backCity, eventCity, footCity } from './elevation'

/** A canvas that writes down the points it is given. */
function pen() {
  const at: number[] = []
  const g = new Proxy({ createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>, {
    get: (o, k: string) => o[k] ?? ((...a: unknown[]) => void at.push(...a.filter((x): x is number => typeof x === 'number'))),
    set: (o, k: string, v) => ((o[k] = v), true),
  })
  return { g: g as unknown as CanvasRenderingContext2D, at }
}
const of = () => '#123456'

describe('the day strip city', () => {
  it('draws every design flat, the same each time, at any width', () => {
    for (let seed = 0; seed < DESIGNS.length; seed++) {
      for (const w of [14, 60, 240]) {
        const [a, b] = [pen(), pen()]
        eventCity(seed, seed % 2 === 0)(a.g, w, 60, 4, '#fff', of)
        eventCity(seed, seed % 2 === 0)(b.g, w, 60, 4, '#fff', of)
        expect(a.at.length, `${seed} at ${w}`).toBeGreaterThan(0)
        expect(a.at.every(Number.isFinite), `${seed} at ${w}`).toBe(true)
        expect(a.at).toEqual(b.at)
      }
    }
    for (const city of [backCity(11), footCity(4)]) {
      const far = pen()
      city(far.g, 1400, 180, 0, '#fff', of)
      expect(far.at.length).toBeGreaterThan(100)
      expect(far.at.every(Number.isFinite)).toBe(true)
    }
  })
})
