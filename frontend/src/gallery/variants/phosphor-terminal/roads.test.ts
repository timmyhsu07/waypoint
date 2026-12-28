import { describe, expect, it } from 'vitest'
import { HALF, plotAt } from './city'
import { along, coil, corner, floorOf, headroom, heightAt, lane, liftOf, node, rocks, spiral, street } from './roads'
import { project } from './iso'
import { camera } from './Terrain'
import { add, streaks, type Sheet } from './traffic'

const sides = [0, 1, 2, 3].map((t) => camera(t, false))

describe('roads on many levels', () => {
  it('never puts two crossing streets at one height, except the ring around the workspaces', () => {
    for (const cam of sides)
      for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) {
        const [up, across] = [corner(cam, street(false, a), b + 1), corner(cam, street(true, b), a + 1)]
        const ring = [a, b].every((n) => n === 1 || n === -2) || [a, b].every((n) => n === 0 || n === -1)
        if (!ring) expect(Math.abs(up - across), `${a} ${b}`).toBeGreaterThan(10)
      }
  })

  it('meets itself at every corner, and stays under the workspaces it passes in front of', () => {
    for (const cam of sides) for (let a = -6; a <= 6; a++) for (const turned of [false, true]) {
      const [s, seen] = [street(turned, a), new Map<number, number>()]
      for (let b = -6; b <= 6; b++) {
        expect(heightAt(cam, s, node(b) - 0.01, seen)).toBeCloseTo(heightAt(cam, s, node(b) + 0.01, seen), 3)
        const [x, y] = turned ? [node(b), s.at] : [s.at, node(b)]
        const z = corner(cam, s, b)
        if (Math.max(Math.abs(x), Math.abs(y)) > HALF + 1 && z > -20) expect(z).toBeLessThanOrEqual(headroom(cam, x, y, 1.2))
      }
      expect(along(cam, s, 0, 6, () => 3).deck.flat().every(Number.isFinite)).toBe(true)
    }
  })

  it('has no ground: blocks and plots stand at heights of their own', () => {
    const low = new Set(Array.from({ length: 60 }, (_, i) => floorOf(i - 30, 4)))
    expect(low.size).toBeGreaterThan(4)
    expect(floorOf(2, 0)).toBeLessThan(-50)
    expect(new Set([0, 1, 2, 3, 4].map(liftOf)).size).toBe(5)
    for (const cam of sides) {
      const all = rocks(cam, 5)
      expect(all).toHaveLength(6)
      expect(project(cam, ...all[5].base[0])[1]).toBeGreaterThan(project(cam, ...all[0].base[0])[1])
      expect(coil(cam, spiral(cam, -3, 2)).length).toBeGreaterThan(5)
    }
    expect(plotAt(0).w).toBe(13)
  })

  it('keeps a car on its lane, and shows only what can be seen of it', () => {
    const s = street(false, 3)
    const [now, then] = [lane(s, 1, 50, -20, 20), lane(s, 1, 50.1, -20, 20)]
    expect(now.length).toBeGreaterThan(3)
    for (const u of now.filter((x) => x < 19)) expect(then.some((v) => Math.abs(v - u - s.pace * 0.1) < 1e-6)).toBe(true)
    const half: Sheet = { w: 10, h: 10, on: new Uint8Array(100).map((_, i) => (i % 10 < 5 ? 1 : 0)) }
    const fit = { k: 1, x: 0, y: 0 }
    const [free, hidden, cut] = [streaks(), streaks(), streaks()]
    add(free, [1, 4], [3, 2], half, fit)
    add(hidden, [8, 4], [7, 2], half, fit)
    add(cut, [1, 4], [9, 2], half, fit)
    expect(free.coming).toEqual([[1, 4], [3, 2]])
    expect(hidden.coming).toEqual([])
    expect(cut.coming[1][0]).toBeLessThan(5)
    const away = streaks()
    add(away, [1, 2], [3, 4], half, fit)
    expect(away.going).toHaveLength(2)
  })
})
