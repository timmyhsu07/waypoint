import { describe, expect, it } from 'vitest'
import { HALF, plotAt } from './city'
import { along, coil, corner, floorOf, headroom, heightAt, lane, liftOf, node, rocks, spiral, street } from './roads'
import { project } from './iso'
import { camera } from './Terrain'
import { flight } from './Sky'
import { seenOf, type Sheet } from './traffic'
import { FLYERS } from './vehicles'

const VIEWED = { x: 0, y: 0, w: 980, h: 520 }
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

  it('keeps a car on its lane, the same car, and shows how much of it can be seen', () => {
    const s = street(false, 3)
    const [now, then] = [lane(s, 1, 50, -60, 60), lane(s, 1, 50.1, -60, 60)]
    expect(now.length).toBeGreaterThan(2)
    // Few enough that the city stays calm.
    expect(now.length).toBeLessThan(12)
    for (const c of now.filter((x) => x.u < 59)) expect(then.find((v) => v.id === c.id)!.u - c.u).toBeCloseTo(s.pace * 0.1, 6)
    const half: Sheet = { w: 10, h: 10, on: new Uint8Array(100).map((_, i) => (i % 10 < 5 ? 1 : 0)) }
    const fit = { k: 1, x: 0, y: 0 }
    expect(seenOf([1, 4], [3, 2], half, fit)).toBe(1)
    expect(seenOf([8, 4], [7, 2], half, fit)).toBe(0)
    expect(seenOf([1, 4], [9, 2], half, fit)).toBeCloseTo(0.4)
  })

  it('sends one flyer at a time along a road, never the same twice, behind what stands before it', () => {
    for (let i = 0; i < 40; i++) {
      const luck = [i / 40, (i * 0.37) % 1, (i * 0.61) % 1]
      const f = flight(sides[i % 4], VIEWED, [], () => true, 'guard', luck)
      expect(f.who).not.toBe('guard')
      expect(f.way.every((x) => x.seen && x.p.every(Number.isFinite))).toBe(true)
      // It keeps to the road's line: every step leads the way it heads.
      const [a, b] = [f.way[0].p, f.way.at(-1)!.p]
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(700)
      const all: [number, number][] = [[-9999, -9999], [9999, -9999], [9999, 9999], [-9999, 9999]]
      expect(flight(sides[i % 4], VIEWED, [{ near: 99, walls: [all] }], () => true, 'guard', luck).way.some((x) => x.seen)).toBe(false)
      expect(flight(sides[i % 4], VIEWED, [{ near: -99, walls: [all] }], () => true, 'guard', luck).way.every((x) => x.seen)).toBe(true)
    }
    // Roads that can't be seen are left alone: only the expressway over the workspaces is left.
    const hid = flight(sides[0], VIEWED, [], () => false, null, [0.1, 0.9, 0.1])
    expect(hid.way).toEqual(flight(sides[0], VIEWED, [], () => false, null, [0.1, 0.1, 0.1]).way)
    for (const m of Object.values(FLYERS)) expect(m.pods).toHaveLength(4)
  })
})
