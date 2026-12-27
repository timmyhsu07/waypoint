import { describe, expect, it } from 'vitest'
import { nearPlates, type Plate } from './plates'

const plate = (id: string, x: number, y: number): Plate => ({ id, right: x > 490, y: 0, anchor: [x, y] })

describe("the city's boxes on a small screen", () => {
  it('keeps every box, three to a row, over and under the city, none on another', () => {
    for (const n of [1, 6, 8, 11]) {
      const list = Array.from({ length: n }, (_, i) => plate(`w${i}`, 150 + ((i * 173) % 700), 120 + ((i * 97) % 330)))
      const out = nearPlates(list)
      expect(out.map((p) => p.id).sort()).toEqual(list.map((p) => p.id).sort())
      expect(new Set(out.map((p) => `${p.x} ${p.y}`)).size).toBe(n)
      for (const y of new Set(out.map((p) => p.y))) {
        const row = out.filter((p) => p.y === y)
        expect(row.length).toBeLessThanOrEqual(3)
        expect(row.map((p) => p.anchor[0])).toEqual(row.map((p) => p.anchor[0]).sort((a, b) => a - b))
      }
    }
  })
})
